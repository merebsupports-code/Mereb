package com.addisbridge.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class SecurityApiFilter extends OncePerRequestFilter {
    private static final Pattern PROBE = Pattern.compile(
            "(?i)(<script|javascript:|onerror\\s*=|onload\\s*=|\\bunion\\s+select\\b|\\bdrop\\s+table\\b|\\.\\./|\\.\\.\\\\|/etc/passwd)"
    );
    private final int limitPerMin;
    private final ConcurrentHashMap<String, Deque<Long>> buckets = new ConcurrentHashMap<>();

    public SecurityApiFilter(@Value("${app.security.rate-limit-per-min:300}") int limitPerMin) {
        this.limitPerMin = limitPerMin;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("X-Frame-Options", "SAMEORIGIN");
        res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
        if (req.isSecure()) res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");

        String uri = Objects.toString(req.getRequestURI(), "");
        if (uri.startsWith("/api/")) {
            res.setHeader("Cache-Control", "no-store");
            String q = Objects.toString(req.getQueryString(), "");
            String decoded = q;
            try { decoded = java.net.URLDecoder.decode(q, java.nio.charset.StandardCharsets.UTF_8); } catch (Exception ignored) {}
            if (PROBE.matcher(uri).find() || PROBE.matcher(decoded).find()) {
                res.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                res.setContentType("application/json");
                res.getWriter().write("{\"error\":\"Blocked by security filter.\"}");
                return;
            }
            String ip = Optional.ofNullable(req.getHeader("X-Forwarded-For")).filter(s -> !s.isBlank())
                    .map(s -> s.split(",")[0].trim()).orElse(Objects.toString(req.getRemoteAddr(), "local"));
            if (!allow(ip)) {
                res.setStatus(429);
                res.setHeader("Retry-After", "60");
                res.setContentType("application/json");
                res.getWriter().write("{\"error\":\"Too many requests. Please wait a minute.\"}");
                return;
            }
        }
        chain.doFilter(req, res);
    }

    private boolean allow(String ip) {
        long now = System.currentTimeMillis(), cut = now - 60_000L;
        Deque<Long> q = buckets.computeIfAbsent(ip, k -> new ArrayDeque<>());
        synchronized (q) {
            while (!q.isEmpty() && q.peekFirst() < cut) q.pollFirst();
            if (q.size() >= limitPerMin) return false;
            q.addLast(now);
            return true;
        }
    }
}
