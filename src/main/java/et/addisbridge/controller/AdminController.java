package et.addisbridge.controller;

import et.addisbridge.config.AppProperties;
import et.addisbridge.exception.ApiException;
import et.addisbridge.security.AuthSupport;
import et.addisbridge.security.AuthUser;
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
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@RestController
@RequestMapping("/api/admin")
@Tag(name = "Administration", description = "User CRUD, organization verification queue, settings/categories, audit ledger verification, and backup")
public class AdminController {
    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwordEncoder;
    private final AuditService audit;
    private final NotificationService notifications;
    private final AppProperties properties;

    public AdminController(JdbcTemplate jdbc, PasswordEncoder passwordEncoder, AuditService audit,
                           NotificationService notifications, AppProperties properties) {
        this.jdbc = jdbc;
        this.passwordEncoder = passwordEncoder;
        this.audit = audit;
        this.notifications = notifications;
        this.properties = properties;
    }

    public record CreateUserBody(
            @NotBlank @Email String email,
            @NotBlank @Size(min = 8) String password,
            @NotBlank String fullName,
            @NotBlank String role,
            String organizationName,
            String organizationType,
            String phone,
            String region
    ) {}

    @GetMapping("/users")
    @Operation(summary = "List and filter all users")
    public List<Map<String, Object>> listUsers(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String role,
            @RequestParam(required = false) String verificationStatus
    ) {
        AuthSupport.requireRoles("ADMIN");
        StringBuilder sql = new StringBuilder(
                """
                SELECT id, email, full_name, phone, role, organization_name, organization_type,
                       tin_number, trade_license_no, region, city, verification_status, verification_notes,
                       is_active, last_login_at, created_at
                FROM users WHERE 1=1
                """);
        List<Object> params = new ArrayList<>();
        if (q != null && !q.isBlank()) {
            String like = "%" + q.trim().toLowerCase() + "%";
            sql.append(" AND (LOWER(full_name) LIKE ? OR LOWER(email) LIKE ? OR LOWER(COALESCE(organization_name,'')) LIKE ?) ");
            params.add(like); params.add(like); params.add(like);
        }
        if (role != null && !role.isBlank()) { sql.append(" AND role = ? "); params.add(role.toUpperCase()); }
        if (verificationStatus != null && !verificationStatus.isBlank()) { sql.append(" AND verification_status = ? "); params.add(verificationStatus.toUpperCase()); }
        sql.append(" ORDER BY created_at DESC");
        return jdbc.queryForList(sql.toString(), params.toArray());
    }

    @PostMapping("/users")
    @Operation(summary = "Create a new user or evaluator account")
    public Map<String, Object> createUser(@Valid @RequestBody CreateUserBody req, HttpServletRequest httpReq) {
        AuthUser admin = AuthSupport.requireRoles("ADMIN");
        String email = req.email().trim().toLowerCase();
        String hash = passwordEncoder.encode(req.password());
        jdbc.update(
                """
                INSERT INTO users (email, password_hash, full_name, phone, role, organization_name, organization_type,
                    region, avatar_initials, verification_status, is_active)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'VERIFIED', TRUE)
                """,
                email, hash, req.fullName().trim(), req.phone(), req.role().toUpperCase(),
                req.organizationName(), req.organizationType(),
                req.region() != null ? req.region() : "Addis Ababa",
                AppUtil.initials(req.organizationName() != null ? req.organizationName() : req.fullName())
        );
        audit.log(admin, "ADMIN_USER_CREATED", "USER", email, RateLimitFilter.extractIp(httpReq), Map.of("role", req.role()));
        return jdbc.queryForMap("SELECT id, email, full_name, role, organization_name, verification_status, is_active FROM users WHERE LOWER(email) = ?", email);
    }

    @PatchMapping("/users/{id}")
    @Operation(summary = "Update user role, active status, or verification status")
    public Map<String, Object> updateUser(@PathVariable long id, @RequestBody Map<String, Object> body, HttpServletRequest httpReq) {
        AuthUser admin = AuthSupport.requireRoles("ADMIN");
        if (body.containsKey("role")) {
            jdbc.update("UPDATE users SET role=?, updated_at=CURRENT_TIMESTAMP WHERE id=?", String.valueOf(body.get("role")).toUpperCase(), id);
        }
        if (body.containsKey("isActive")) {
            boolean active = Boolean.TRUE.equals(body.get("isActive"));
            if (id == admin.id() && !active) throw ApiException.badRequest("You cannot suspend your own administrator account.");
            jdbc.update("UPDATE users SET is_active=?, updated_at=CURRENT_TIMESTAMP WHERE id=?", active, id);
            if (!active) jdbc.update("UPDATE auth_sessions SET revoked=TRUE WHERE user_id=?", id);
        }
        if (body.containsKey("verificationStatus")) {
            String vs = String.valueOf(body.get("verificationStatus")).toUpperCase();
            String notes = String.valueOf(body.getOrDefault("verificationNotes", ""));
            jdbc.update("UPDATE users SET verification_status=?, verification_notes=?, verified_by=?, verified_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?",
                    vs, notes, admin.id(), id);
            notifications.notifyUser(id, "VERIFICATION",
                    "Account Verification " + vs,
                    "Your organization verification status was updated to " + vs.replace('_', ' ') + (notes.isBlank() ? "." : ": " + notes),
                    "#/profile");
        }
        audit.log(admin, "ADMIN_USER_UPDATED", "USER", id, RateLimitFilter.extractIp(httpReq), body);
        return jdbc.queryForMap("SELECT id, email, full_name, role, organization_name, verification_status, is_active FROM users WHERE id = ?", id);
    }

    @DeleteMapping("/users/{id}")
    @Operation(summary = "Delete a user account")
    public Map<String, Object> deleteUser(@PathVariable long id, HttpServletRequest httpReq) {
        AuthUser admin = AuthSupport.requireRoles("ADMIN");
        if (id == admin.id()) throw ApiException.badRequest("You cannot delete your own administrator account.");
        jdbc.update("DELETE FROM users WHERE id = ?", id);
        audit.log(admin, "ADMIN_USER_DELETED", "USER", id, RateLimitFilter.extractIp(httpReq), null);
        return Map.of("deleted", true);
    }

    @GetMapping("/categories")
    @Operation(summary = "List all job and tender categories")
    public List<Map<String, Object>> listCategories() {
        AuthSupport.requireRoles("ADMIN");
        return jdbc.queryForList("SELECT * FROM categories ORDER BY kind, name");
    }

    @PostMapping("/categories")
    @Operation(summary = "Create a new job or tender category")
    public Map<String, Object> createCategory(@RequestBody Map<String, String> body) {
        AuthSupport.requireRoles("ADMIN");
        String kind = body.getOrDefault("kind", "JOB").toUpperCase();
        String name = body.getOrDefault("name", "").trim();
        if (name.isEmpty()) throw ApiException.badRequest("Category name is required.");
        String slug = AppUtil.slugify(name);
        jdbc.update("INSERT INTO categories (kind, name, slug, description, is_active) VALUES (?, ?, ?, ?, TRUE)",
                kind, name, slug, body.getOrDefault("description", ""));
        return jdbc.queryForMap("SELECT * FROM categories WHERE kind=? AND slug=?", kind, slug);
    }

    @DeleteMapping("/categories/{id}")
    @Operation(summary = "Delete a category")
    public Map<String, Object> deleteCategory(@PathVariable long id) {
        AuthSupport.requireRoles("ADMIN");
        jdbc.update("DELETE FROM categories WHERE id = ?", id);
        return Map.of("deleted", true);
    }

    @GetMapping("/settings")
    @Operation(summary = "Get all platform settings")
    public List<Map<String, Object>> listSettings() {
        AuthSupport.requireRoles("ADMIN");
        return jdbc.queryForList("SELECT * FROM platform_settings ORDER BY category, setting_key");
    }

    @PutMapping("/settings")
    @Operation(summary = "Update platform configuration settings (e.g. FX rates, policy values)")
    public Map<String, Object> updateSettings(@RequestBody Map<String, String> updates, HttpServletRequest httpReq) {
        AuthUser admin = AuthSupport.requireRoles("ADMIN");
        for (Map.Entry<String, String> e : updates.entrySet()) {
            jdbc.update("UPDATE platform_settings SET setting_value=?, updated_by=?, updated_at=CURRENT_TIMESTAMP WHERE setting_key=?",
                    e.getValue(), admin.id(), e.getKey());
        }
        audit.log(admin, "SETTINGS_UPDATED", "SETTINGS", "global", RateLimitFilter.extractIp(httpReq), updates);
        return Map.of("updated", updates.size());
    }

    @GetMapping("/audit-logs")
    @Operation(summary = "Query immutable audit trail")
    public List<Map<String, Object>> auditLogs(@RequestParam(required = false) String action,
                                               @RequestParam(required = false) String q,
                                               @RequestParam(defaultValue = "100") int limit) {
        AuthSupport.requireRoles("ADMIN");
        int safeLimit = Math.max(10, Math.min(500, limit));
        StringBuilder sql = new StringBuilder("SELECT * FROM audit_logs WHERE 1=1 ");
        List<Object> params = new ArrayList<>();
        if (action != null && !action.isBlank()) { sql.append(" AND action = ? "); params.add(action.toUpperCase()); }
        if (q != null && !q.isBlank()) {
            String like = "%" + q.trim().toLowerCase() + "%";
            sql.append(" AND (LOWER(COALESCE(actor_email,'')) LIKE ? OR LOWER(action) LIKE ? OR LOWER(COALESCE(entity_type,'')) LIKE ?) ");
            params.add(like); params.add(like); params.add(like);
        }
        sql.append(" ORDER BY id DESC LIMIT ?");
        params.add(safeLimit);
        return jdbc.queryForList(sql.toString(), params.toArray());
    }

    @GetMapping("/audit-logs/verify")
    @Operation(summary = "Cryptographically verify SHA-256 chain integrity across every audit log row")
    public Map<String, Object> verifyAuditChain() {
        AuthSupport.requireRoles("ADMIN");
        return audit.verifyChainIntegrity();
    }

    @PostMapping("/backup")
    @Operation(summary = "Trigger an online SQL database snapshot backup (H2 SCRIPT TO)")
    public Map<String, Object> triggerBackup(HttpServletRequest httpReq) {
        AuthUser admin = AuthSupport.requireRoles("ADMIN");
        try {
            Path dir = Path.of(properties.getBackupDir()).toAbsolutePath().normalize();
            Files.createDirectories(dir);
            String stamp = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss"));
            Path outFile = dir.resolve("addisbridge-backup-" + stamp + ".sql");
            String escaped = outFile.toString().replace("\\", "/").replace("'", "''");
            jdbc.execute("SCRIPT TO '" + escaped + "'");
            long size = Files.size(outFile);
            audit.log(admin, "DB_BACKUP_CREATED", "BACKUP", outFile.getFileName().toString(), RateLimitFilter.extractIp(httpReq), Map.of("sizeBytes", size));
            return Map.of("backupFile", outFile.getFileName().toString(), "sizeBytes", size, "path", outFile.toString());
        } catch (Exception e) {
            // PostgreSQL fallback notice when SCRIPT TO is H2-only
            throw ApiException.badRequest("Online SQL snapshot uses H2 SCRIPT TO in local mode. For PostgreSQL production, use scripts/backup.ps1 (pg_dump). Detail: " + e.getMessage());
        }
    }
}
