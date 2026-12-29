package et.addisbridge.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {
    private final JwtService jwtService;
    private final JdbcTemplate jdbc;

    public JwtAuthFilter(JwtService jwtService, JdbcTemplate jdbc) {
        this.jwtService = jwtService;
        this.jdbc = jdbc;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String header = req.getHeader("Authorization");
        String token = null;
        if (header != null && header.startsWith("Bearer ")) {
            token = header.substring(7).trim();
        } else if (req.getParameter("token") != null && req.getRequestURI().startsWith("/api/files/")) {
            // Allow token query param strictly for direct browser download links of authenticated documents
            token = req.getParameter("token").trim();
        }

        if (token != null && !token.isEmpty()) {
            JwtService.VerifiedClaims claims = jwtService.verify(token);
            if (claims != null) {
                List<AuthUser> found = jdbc.query(
                        """
                        SELECT u.id, u.email, u.full_name, u.role, u.organization_name, u.organization_type,
                               u.verification_status, s.token_jti, s.revoked, s.expires_at, u.is_active
                        FROM auth_sessions s
                        JOIN users u ON u.id = s.user_id
                        WHERE s.token_jti = ? AND u.id = ?
                        """,
                        (rs, i) -> {
                            boolean revoked = rs.getBoolean("revoked");
                            boolean active = rs.getBoolean("is_active");
                            Timestamp exp = rs.getTimestamp("expires_at");
                            if (revoked || !active || exp == null || exp.toInstant().isBefore(Instant.now())) {
                                return null;
                            }
                            return new AuthUser(
                                    rs.getLong("id"),
                                    rs.getString("email"),
                                    rs.getString("full_name"),
                                    rs.getString("role"),
                                    rs.getString("organization_name"),
                                    rs.getString("organization_type"),
                                    rs.getString("verification_status"),
                                    rs.getString("token_jti")
                            );
                        },
                        claims.jti(), claims.userId()
                );

                if (!found.isEmpty() && found.getFirst() != null) {
                    AuthUser user = found.getFirst();
                    var auth = new UsernamePasswordAuthenticationToken(
                            user,
                            null,
                            List.of(new SimpleGrantedAuthority("ROLE_" + user.role()))
                    );
                    SecurityContextHolder.getContext().setAuthentication(auth);
                }
            }
        }
        chain.doFilter(req, res);
    }
}
