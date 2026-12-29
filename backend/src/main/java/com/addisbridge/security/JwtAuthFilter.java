package com.addisbridge.security;

import com.addisbridge.repository.AuthSessionRepository;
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
import java.util.List;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {
    private final CryptoService crypto;
    private final AuthSessionRepository sessions;

    public JwtAuthFilter(CryptoService crypto, AuthSessionRepository sessions) {
        this.crypto = crypto;
        this.sessions = sessions;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String h = req.getHeader("Authorization");
        String token = (h != null && h.startsWith("Bearer ")) ? h.substring(7).trim() : null;
        if (token == null && req.getParameter("token") != null &&
                (req.getRequestURI().startsWith("/api/reports/") || req.getRequestURI().startsWith("/api/files/"))) {
            token = req.getParameter("token").trim();
        }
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
        }
        chain.doFilter(req, res);
    }
}
