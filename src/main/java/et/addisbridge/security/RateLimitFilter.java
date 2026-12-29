package et.addisbridge.security;

import et.addisbridge.config.AppProperties;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class RateLimitFilter extends OncePerRequestFilter {
    private final int authLimit;
    private final int apiLimit;
    private final Map<String, WindowCounter> counters = new ConcurrentHashMap<>();

    private static class WindowCounter {
        long windowEpochMin;
        int count;
        WindowCounter(long windowEpochMin) { this.windowEpochMin = windowEpochMin; this.count = 0; }
    }

    public RateLimitFilter(AppProperties properties) {
        this.authLimit = properties.getRateLimitAuthPerMinute();
        this.apiLimit = properties.getRateLimitApiPerMinute();
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String path = req.getRequestURI();
        if (!path.startsWith("/api/")) {
            chain.doFilter(req, res);
            return;
        }
        boolean isAuth = path.startsWith("/api/auth/login") || path.startsWith("/api/auth/register");
        int limit = isAuth ? authLimit : apiLimit;
        String ip = extractIp(req);
        String key = ip + "|" + (isAuth ? "auth" : "api");
        long minute = Instant.now().getEpochSecond() / 60;

        WindowCounter counter = counters.compute(key, (k, existing) -> {
            if (existing == null || existing.windowEpochMin != minute) {
                WindowCounter nc = new WindowCounter(minute);
                nc.count = 1;
                return nc;
            }
            existing.count++;
            return existing;
        });

        if (counters.size() > 5000) {
            counters.entrySet().removeIf(e -> e.getValue().windowEpochMin < minute - 1);
        }

        if (counter.count > limit) {
            res.setStatus(429);
            res.setContentType("application/json");
            res.getWriter().write("{\"error\":\"RATE_LIMITED\",\"message\":\"Too many requests. Please wait a moment and try again.\"}");
            return;
        }

        chain.doFilter(req, res);
    }

    public static String extractIp(HttpServletRequest req) {
        String xff = req.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            return xff.split(",")[0].trim();
        }
        return req.getRemoteAddr();
    }
}
