package com.addisbridge.security;

import com.addisbridge.entity.CloudApiKey;
import com.addisbridge.entity.User;
import com.addisbridge.repository.AuthSessionRepository;
import com.addisbridge.repository.CloudApiKeyRepository;
import com.addisbridge.repository.UserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.*;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {
    private final CryptoService crypto;
    private final AuthSessionRepository sessions;
    private final CloudApiKeyRepository apiKeys;
    private final UserRepository users;

    public JwtAuthFilter(CryptoService crypto, AuthSessionRepository sessions,
                         CloudApiKeyRepository apiKeys, UserRepository users) {
        this.crypto = crypto;
        this.sessions = sessions;
        this.apiKeys = apiKeys;
        this.users = users;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String h = req.getHeader("Authorization");
        String token = (h != null && h.startsWith("Bearer ")) ? h.substring(7).trim() : null;
        if (token != null && !token.isEmpty()) {
            CryptoService.JwtClaims claims = crypto.verifyJwt(token);
            if (claims != null) {
                sessions.findById(claims.jti()).ifPresent(s -> {
                    if (!s.isRevoked() && s.getExpiresAt().isAfter(LocalDateTime.now()) &&
                            "ACTIVE".equals(s.getUser().getAccountStatus())) {
                        AuthUser au = new AuthUser(claims.userId(), claims.email(), claims.role(), claims.jti());
                        var auth = new UsernamePasswordAuthenticationToken(au, null,
                                List.of(new SimpleGrantedAuthority("ROLE_" + claims.role())));
                        SecurityContextHolder.getContext().setAuthentication(auth);
                    }
                });
            }
        } else {
            // Allow external websites to connect strictly to /api/storage/** via X-API-Key
            String apiKey = req.getHeader("X-API-Key");
            String uri = Objects.toString(req.getRequestURI(), "");
            if (apiKey != null && !apiKey.isBlank() && uri.startsWith("/api/storage/")) {
                String hash = crypto.sha256(apiKey.trim());
                Optional<CloudApiKey> found = apiKeys.findByKeyHashAndActiveTrue(hash);
                if (found.isPresent()) {
                    CloudApiKey key = found.get();
                    String neededScope = switch (req.getMethod().toUpperCase(Locale.ROOT)) {
                        case "GET", "HEAD" -> "READ";
                        case "DELETE" -> "DELETE";
                        default -> "WRITE";
                    };
                    if (Set.of(key.getScopes().toUpperCase(Locale.ROOT).split(",")).contains(neededScope)) {
                        User owner = users.findAll().stream()
                                .filter(u -> u.getRole() != null && "SUPER_ADMIN".equals(u.getRole().getName()))
                                .findFirst().orElse(null);
                        if (owner != null) {
                            key.setRequestCount(key.getRequestCount() + 1);
                            key.setLastUsedAt(LocalDateTime.now());
                            apiKeys.save(key);
                            AuthUser au = new AuthUser(owner.getId(), "apikey:" + key.getProjectName(), "SUPER_ADMIN", "apikey-" + key.getId());
                            var auth = new UsernamePasswordAuthenticationToken(au, null,
                                    List.of(new SimpleGrantedAuthority("ROLE_SUPER_ADMIN")));
                            SecurityContextHolder.getContext().setAuthentication(auth);
                        }
                    } else {
                        res.setStatus(HttpServletResponse.SC_FORBIDDEN);
                        res.setContentType("application/json");
                        res.getWriter().write("{\"error\":\"API key lacks required scope: " + neededScope + "\"}");
                        return;
                    }
                }
            }
        }
        chain.doFilter(req, res);
    }
}
