package com.addisbridge.controller;

import com.addisbridge.entity.*;
import com.addisbridge.exception.GlobalExceptionHandler.ApiException;
import com.addisbridge.repository.*;
import com.addisbridge.security.AuthUser;
import com.addisbridge.service.PlatformService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api")
public class AdminAndNotificationController {
    private final UserRepository userRepo;
    private final UserProfileRepository profileRepo;
    private final RoleRepository roleRepo;
    private final NotificationRepository notifRepo;
    private final AuditLogRepository auditRepo;
    private final AuthSessionRepository sessionRepo;
    private final PasswordEncoder encoder;
    private final PlatformService platform;

    public AdminAndNotificationController(UserRepository userRepo, UserProfileRepository profileRepo,
                                          RoleRepository roleRepo, NotificationRepository notifRepo,
                                          AuditLogRepository auditRepo, AuthSessionRepository sessionRepo,
                                          PasswordEncoder encoder, PlatformService platform) {
        this.userRepo = userRepo; this.profileRepo = profileRepo; this.roleRepo = roleRepo;
        this.notifRepo = notifRepo; this.auditRepo = auditRepo; this.sessionRepo = sessionRepo;
        this.encoder = encoder; this.platform = platform;
    }

    @GetMapping("/notifications")
    public Map<String, Object> myNotifications(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        return Map.of("items", notifRepo.findTop40ByUserIdOrderByCreatedAtDesc(au.id()),
                "unread", notifRepo.countByUserIdAndReadFalse(au.id()));
    }

    @PostMapping("/notifications/read-all")
    public Map<String, Object> readAll(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        notifRepo.findTop40ByUserIdOrderByCreatedAtDesc(au.id()).forEach(n -> { n.setRead(true); notifRepo.save(n); });
        return Map.of("ok", true);
    }

    @GetMapping("/admin/users")
    public List<Map<String, Object>> users() {
        return userRepo.findAll().stream().map(u -> {
            UserProfile p = profileRepo.findByUserId(u.getId()).orElse(null);
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", u.getId()); m.put("email", u.getEmail());
            m.put("username", Objects.toString(u.getUsername(), ""));
            m.put("fullName", p != null ? p.getFullName() : u.getEmail());
            m.put("role", u.getRole().getName()); m.put("roleDisplay", u.getRole().getDisplayName());
            m.put("emailVerified", u.isEmailVerified()); m.put("accountStatus", u.getAccountStatus());
            m.put("createdAt", u.getCreatedAt().toString());
            return m;
        }).toList();
    }

    @PatchMapping("/admin/users/{id}")
    public Map<String, Object> updateUser(@PathVariable Long id, @RequestBody Map<String, String> b, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        User u = userRepo.findById(id).orElseThrow();
        if (b.containsKey("accountStatus")) {
            u.setAccountStatus(b.get("accountStatus"));
            if (!"ACTIVE".equals(u.getAccountStatus())) sessionRepo.findByUserId(id).forEach(s -> { s.setRevoked(true); sessionRepo.save(s); });
        }
        if (b.containsKey("role")) u.setRole(roleRepo.findByName(b.get("role")).orElseThrow());
        if ("true".equals(b.get("emailVerified"))) u.setEmailVerified(true);
        userRepo.save(u);
        platform.audit(au.email(), au.role(), "ADMIN_USER_UPDATED", "USER", id, b.toString());
        return Map.of("ok", true);
    }

    @PostMapping("/admin/users/{id}/reset-password")
    public Map<String, Object> resetPw(@PathVariable Long id, @RequestBody Map<String, String> b, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        String pw = b.getOrDefault("newPassword", "");
        if (pw.length() < 6) throw new ApiException(HttpStatus.BAD_REQUEST, "Password must be at least 6 characters.");
        User u = userRepo.findById(id).orElseThrow();
        u.setPasswordHash(encoder.encode(pw)); userRepo.save(u);
        sessionRepo.findByUserId(id).forEach(s -> { s.setRevoked(true); sessionRepo.save(s); });
        platform.audit(au.email(), au.role(), "ADMIN_PASSWORD_RESET", "USER", id, "Reset by administrator");
        return Map.of("ok", true);
    }

    @GetMapping("/admin/audit-logs")
    public List<AuditLog> auditLogs() { return auditRepo.findTop100ByOrderByIdDesc(); }

    @GetMapping("/admin/audit-logs/verify")
    public Map<String, Object> verifyAudit() { return platform.verifyAuditChain(); }
}
