package et.addisbridge.controller;

import et.addisbridge.exception.ApiException;
import et.addisbridge.security.AuthSupport;
import et.addisbridge.security.AuthUser;
import et.addisbridge.security.JwtService;
import et.addisbridge.security.RateLimitFilter;
import et.addisbridge.service.AuditService;
import et.addisbridge.service.NotificationService;
import et.addisbridge.util.AppUtil;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.sql.PreparedStatement;
import java.sql.Timestamp;
import java.util.*;

@RestController
@RequestMapping("/api/auth")
@Tag(name = "Authentication", description = "Registration, login, sessions, profile updates, and password management")
public class AuthController {
    private static final Set<String> SELF_REGISTER_ROLES = Set.of(
            "JOB_SEEKER", "EMPLOYER", "RECRUITMENT_AGENCY", "PROCUREMENT_ENTITY", "SUPPLIER"
    );

    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuditService audit;
    private final NotificationService notifications;

    public AuthController(JdbcTemplate jdbc, PasswordEncoder passwordEncoder, JwtService jwtService,
                          AuditService audit, NotificationService notifications) {
        this.jdbc = jdbc;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.audit = audit;
        this.notifications = notifications;
    }

    public record RegisterRequest(
            @NotBlank @Email String email,
            @NotBlank @Size(min = 8, max = 100) String password,
            @NotBlank @Size(min = 2, max = 160) String fullName,
            @NotBlank String role,
            String phone,
            String organizationName,
            String organizationType,
            String tinNumber,
            String tradeLicenseNo,
            String region,
            String city,
            String sector,
            String skills,
            String education,
            Integer experienceYears
    ) {}

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password
    ) {}

    public record ProfileUpdateRequest(
            @NotBlank @Size(min = 2, max = 160) String fullName,
            String phone,
            String organizationName,
            String organizationType,
            String tinNumber,
            String tradeLicenseNo,
            String region,
            String city,
            String address,
            String website,
            String bio,
            String skills,
            String education,
            Integer experienceYears,
            String sector
    ) {}

    public record PasswordChangeRequest(
            @NotBlank String currentPassword,
            @NotBlank @Size(min = 8, max = 100) String newPassword
    ) {}

    @PostMapping("/register")
    @Operation(summary = "Register a new stakeholder account")
    public Map<String, Object> register(@Valid @RequestBody RegisterRequest req, HttpServletRequest httpReq) {
        String role = req.role().trim().toUpperCase();
        if (!SELF_REGISTER_ROLES.contains(role)) {
            throw ApiException.badRequest("Invalid self-registration role. Choose Job Seeker, Employer, Agency, Procurement Entity, or Supplier/Contractor.");
        }
        String email = req.email().trim().toLowerCase();
        Integer exists = jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE LOWER(email) = ?", Integer.class, email);
        if (exists != null && exists > 0) {
            throw ApiException.conflict("An account with this email already exists.");
        }

        boolean isOrg = !role.equals("JOB_SEEKER");
        if (isOrg && (req.organizationName() == null || req.organizationName().isBlank())) {
            throw ApiException.badRequest("Organization name is required for institutional and business accounts.");
        }

        String verification = isOrg ? "PENDING_VERIFICATION" : "VERIFIED";
        String orgType = req.organizationType() != null && !req.organizationType().isBlank()
                ? req.organizationType().toUpperCase()
                : (role.equals("PROCUREMENT_ENTITY") ? "GOVERNMENT" : role.equals("SUPPLIER") ? "SUPPLIER" : isOrg ? "PRIVATE" : null);

        String hash = passwordEncoder.encode(req.password());
        String initials = AppUtil.initials(isOrg ? req.organizationName() : req.fullName());

        KeyHolder kh = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    """
                    INSERT INTO users (email, password_hash, full_name, phone, role, organization_name, organization_type,
                        tin_number, trade_license_no, region, city, sector, skills, education, experience_years,
                        avatar_initials, verification_status, is_active)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)
                    """,
                    new String[]{"id"}
            );
            ps.setString(1, email);
            ps.setString(2, hash);
            ps.setString(3, req.fullName().trim());
            ps.setString(4, req.phone());
            ps.setString(5, role);
            ps.setString(6, isOrg ? req.organizationName().trim() : null);
            ps.setString(7, orgType);
            ps.setString(8, req.tinNumber());
            ps.setString(9, req.tradeLicenseNo());
            ps.setString(10, req.region() != null && !req.region().isBlank() ? req.region() : "Addis Ababa");
            ps.setString(11, req.city() != null && !req.city().isBlank() ? req.city() : "Addis Ababa");
            ps.setString(12, req.sector());
            ps.setString(13, req.skills());
            ps.setString(14, req.education());
            ps.setInt(15, AppUtil.safeInt(req.experienceYears(), 0, 0, 60));
            ps.setString(16, initials);
            ps.setString(17, verification);
            return ps;
        }, kh);

        long userId = kh.getKey().longValue();
        String ip = RateLimitFilter.extractIp(httpReq);
        audit.logRaw(userId, email, role, "USER_REGISTERED", "USER", String.valueOf(userId), ip,
                Map.of("verificationStatus", verification, "organizationName", req.organizationName() == null ? "" : req.organizationName()));

        if (isOrg) {
            notifications.notifyRole("ADMIN", "VERIFICATION",
                    "New Organization Pending Verification",
                    req.organizationName() + " (" + role.replace('_', ' ') + ") registered and awaits verification.",
                    "#/admin/verifications");
        }

        return issueSessionResponse(userId, email, role, httpReq);
    }

    @PostMapping("/login")
    @Operation(summary = "Authenticate and receive a JWT access token")
    public Map<String, Object> login(@Valid @RequestBody LoginRequest req, HttpServletRequest httpReq) {
        String email = req.email().trim().toLowerCase();
        String ip = RateLimitFilter.extractIp(httpReq);
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT id, email, password_hash, role, is_active FROM users WHERE LOWER(email) = ?", email);
        if (rows.isEmpty()) {
            audit.logRaw(null, email, "ANONYMOUS", "LOGIN_FAILED", "USER", null, ip, Map.of("reason", "unknown_email"));
            throw ApiException.unauthorized("Invalid email or password.");
        }
        Map<String, Object> user = rows.getFirst();
        if (!Boolean.TRUE.equals(user.get("is_active"))) {
            audit.logRaw(((Number) user.get("id")).longValue(), email, String.valueOf(user.get("role")),
                    "LOGIN_BLOCKED", "USER", String.valueOf(user.get("id")), ip, Map.of("reason", "suspended"));
            throw ApiException.forbidden("This account has been suspended. Please contact the administrator.");
        }
        if (!passwordEncoder.matches(req.password(), String.valueOf(user.get("password_hash")))) {
            audit.logRaw(((Number) user.get("id")).longValue(), email, String.valueOf(user.get("role")),
                    "LOGIN_FAILED", "USER", String.valueOf(user.get("id")), ip, Map.of("reason", "bad_password"));
            throw ApiException.unauthorized("Invalid email or password.");
        }

        long userId = ((Number) user.get("id")).longValue();
        String role = String.valueOf(user.get("role"));
        jdbc.update("UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?", userId);
        audit.logRaw(userId, email, role, "LOGIN_SUCCESS", "USER", String.valueOf(userId), ip, null);
        return issueSessionResponse(userId, email, role, httpReq);
    }

    @PostMapping("/logout")
    @Operation(summary = "Revoke current session token")
    public Map<String, Object> logout(HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireUser();
        jdbc.update("UPDATE auth_sessions SET revoked = TRUE WHERE token_jti = ?", user.tokenJti());
        audit.log(user, "LOGOUT", "USER", user.id(), RateLimitFilter.extractIp(httpReq), null);
        return Map.of("message", "Signed out successfully.");
    }

    @GetMapping("/me")
    @Operation(summary = "Get current authenticated user profile")
    public Map<String, Object> me() {
        AuthUser user = AuthSupport.requireUser();
        Map<String, Object> profile = safeUserById(user.id());
        Long unread = jdbc.queryForObject(
                "SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = FALSE", Long.class, user.id());
        List<Map<String, Object>> docs = jdbc.queryForList(
                """
                SELECT d.id, d.doc_type, d.title, d.reference_no, d.expiry_date, d.status, d.file_id,
                       f.original_name, f.file_size, d.created_at
                FROM user_documents d
                LEFT JOIN stored_files f ON f.id = d.file_id
                WHERE d.user_id = ?
                ORDER BY d.created_at DESC
                """, user.id());
        profile.put("unreadNotifications", unread);
        profile.put("documents", docs);
        return profile;
    }

    @PutMapping("/profile")
    @Operation(summary = "Update authenticated user profile")
    public Map<String, Object> updateProfile(@Valid @RequestBody ProfileUpdateRequest req, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireUser();
        jdbc.update(
                """
                UPDATE users SET full_name=?, phone=?, organization_name=?, organization_type=?, tin_number=?,
                    trade_license_no=?, region=?, city=?, address=?, website=?, bio=?, skills=?, education=?,
                    experience_years=?, sector=?, avatar_initials=?, updated_at=CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                req.fullName().trim(), req.phone(), req.organizationName(), req.organizationType(), req.tinNumber(),
                req.tradeLicenseNo(), req.region(), req.city(), req.address(), req.website(), req.bio(),
                req.skills(), req.education(), AppUtil.safeInt(req.experienceYears(), 0, 0, 60),
                req.sector(), AppUtil.initials(req.organizationName() != null && !req.organizationName().isBlank() ? req.organizationName() : req.fullName()),
                user.id()
        );
        audit.log(user, "PROFILE_UPDATED", "USER", user.id(), RateLimitFilter.extractIp(httpReq), null);
        return safeUserById(user.id());
    }

    @PostMapping("/change-password")
    @Operation(summary = "Change password and revoke other sessions")
    public Map<String, Object> changePassword(@Valid @RequestBody PasswordChangeRequest req, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireUser();
        String existingHash = jdbc.queryForObject("SELECT password_hash FROM users WHERE id = ?", String.class, user.id());
        if (!passwordEncoder.matches(req.currentPassword(), existingHash)) {
            throw ApiException.badRequest("Current password is incorrect.");
        }
        String newHash = passwordEncoder.encode(req.newPassword());
        jdbc.update("UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", newHash, user.id());
        jdbc.update("UPDATE auth_sessions SET revoked = TRUE WHERE user_id = ? AND token_jti <> ?", user.id(), user.tokenJti());
        audit.log(user, "PASSWORD_CHANGED", "USER", user.id(), RateLimitFilter.extractIp(httpReq), null);
        return Map.of("message", "Password updated and other active sessions revoked.");
    }

    @GetMapping("/sessions")
    @Operation(summary = "List active sessions for current user")
    public List<Map<String, Object>> sessions() {
        AuthUser user = AuthSupport.requireUser();
        return jdbc.queryForList(
                "SELECT id, token_jti, ip_address, user_agent, revoked, expires_at, created_at FROM auth_sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT 20",
                user.id()
        );
    }

    @PostMapping("/sessions/revoke-others")
    @Operation(summary = "Revoke all sessions except the current one")
    public Map<String, Object> revokeOthers() {
        AuthUser user = AuthSupport.requireUser();
        int count = jdbc.update("UPDATE auth_sessions SET revoked = TRUE WHERE user_id = ? AND token_jti <> ? AND revoked = FALSE",
                user.id(), user.tokenJti());
        return Map.of("revokedCount", count);
    }

    @PostMapping("/documents")
    @Operation(summary = "Attach a verification or resume document metadata record")
    public Map<String, Object> addDocument(@RequestBody Map<String, Object> req, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireUser();
        String docType = String.valueOf(req.getOrDefault("docType", "RESUME"));
        String title = String.valueOf(req.getOrDefault("title", "Uploaded Document")).trim();
        Long fileId = req.get("fileId") != null ? ((Number) req.get("fileId")).longValue() : null;
        String refNo = req.get("referenceNo") != null ? String.valueOf(req.get("referenceNo")) : null;
        String expiry = req.get("expiryDate") != null && !String.valueOf(req.get("expiryDate")).isBlank()
                ? String.valueOf(req.get("expiryDate")) : null;

        jdbc.update(
                "INSERT INTO user_documents (user_id, doc_type, title, file_id, reference_no, expiry_date, status) VALUES (?, ?, ?, ?, ?, ?, 'SUBMITTED')",
                user.id(), docType, title, fileId, refNo, expiry == null ? null : java.sql.Date.valueOf(expiry)
        );
        audit.log(user, "DOCUMENT_ATTACHED", "USER_DOCUMENT", user.id(), RateLimitFilter.extractIp(httpReq), Map.of("docType", docType, "title", title));
        return Map.of("message", "Document attached successfully.");
    }

    private Map<String, Object> issueSessionResponse(long userId, String email, String role, HttpServletRequest httpReq) {
        JwtService.IssuedToken issued = jwtService.issueToken(userId, email, role);
        String ua = httpReq.getHeader("User-Agent");
        if (ua != null && ua.length() > 250) ua = ua.substring(0, 250);
        jdbc.update(
                "INSERT INTO auth_sessions (user_id, token_jti, ip_address, user_agent, revoked, expires_at) VALUES (?, ?, ?, ?, FALSE, ?)",
                userId, issued.jti(), RateLimitFilter.extractIp(httpReq), ua, Timestamp.from(issued.expiresAt())
        );
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("token", issued.token());
        res.put("expiresAt", issued.expiresAt().toString());
        res.put("user", safeUserById(userId));
        return res;
    }

    private Map<String, Object> safeUserById(long id) {
        return jdbc.queryForMap(
                """
                SELECT id, email, full_name, phone, role, organization_name, organization_type,
                       tin_number, trade_license_no, tax_clearance_status, region, city, address,
                       website, bio, skills, education, experience_years, sector, avatar_initials,
                       verification_status, verification_notes, is_active, last_login_at, created_at
                FROM users WHERE id = ?
                """, id);
    }
}
