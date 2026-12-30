package com.addisbridge.security;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
@EnableWebSecurity
public class SecurityConfig {
    private final JwtAuthFilter jwtAuthFilter;
    public SecurityConfig(JwtAuthFilter jwtAuthFilter) { this.jwtAuthFilter = jwtAuthFilter; }

    @Bean
    public PasswordEncoder passwordEncoder() { return new BCryptPasswordEncoder(10); }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .csrf(csrf -> csrf.disable()) // Stateless Bearer JWT REST API
            .cors(cors -> {})
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .headers(h -> h.frameOptions(f -> f.sameOrigin()).contentTypeOptions(c -> {}))
            .exceptionHandling(e -> e
                .authenticationEntryPoint((rq, rs, ex) -> {
                    rs.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                    rs.setContentType("application/json");
                    rs.getWriter().write("{\"error\":\"Authentication required. Please sign in.\"}");
                })
                .accessDeniedHandler((rq, rs, ex) -> {
                    rs.setStatus(HttpServletResponse.SC_FORBIDDEN);
                    rs.setContentType("application/json");
                    rs.getWriter().write("{\"error\":\"Access denied for your role.\"}");
                }))
            .authorizeHttpRequests(a -> a
                .requestMatchers("/", "/*.html", "/css/**", "/js/**", "/images/**", "/swagger-ui.html", "/swagger-ui/**", "/v3/api-docs/**").permitAll()
                .requestMatchers("/api/public/**", "/api/auth/login", "/api/auth/register", "/api/auth/forgot-password", "/api/auth/reset-password", "/api/auth/verify-email", "/api/auth/2fa/verify-login").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/jobs", "/api/tenders", "/api/tenders/*", "/api/categories", "/api/users/*/photo").permitAll()
                .requestMatchers("/api/admin/**").hasRole("SUPER_ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/jobs").hasAnyRole("EMPLOYER", "SUPER_ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/tenders").hasAnyRole("PROCUREMENT_OFFICER", "SUPER_ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/bids").hasAnyRole("SUPPLIER", "SUPER_ADMIN")
                .requestMatchers("/api/**").authenticated()
                .anyRequest().permitAll())
            .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    public org.springframework.web.cors.CorsConfigurationSource corsConfigurationSource() {
        var cfg = new org.springframework.web.cors.CorsConfiguration();
        cfg.setAllowedOriginPatterns(java.util.List.of(
                "http://localhost:*", "http://127.0.0.1:*", "https://*.mereb.et", "null"
        ));
        cfg.setAllowedMethods(java.util.List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        cfg.setAllowedHeaders(java.util.List.of("Authorization", "Content-Type", "X-Requested-With", "X-API-Key"));
        cfg.setExposedHeaders(java.util.List.of("Content-Disposition", "Content-Length"));
        cfg.setAllowCredentials(true);
        cfg.setMaxAge(3600L);
        var src = new org.springframework.web.cors.UrlBasedCorsConfigurationSource();
        src.registerCorsConfiguration("/api/**", cfg);
        return src;
    }
}
