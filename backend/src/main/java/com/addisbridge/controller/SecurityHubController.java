package com.addisbridge.controller;

import com.addisbridge.entity.*;
import com.addisbridge.exception.GlobalExceptionHandler.ApiException;
import com.addisbridge.repository.*;
import com.addisbridge.security.AuthUser;
import com.addisbridge.security.CryptoService;
import com.addisbridge.service.PlatformService;
import com.addisbridge.service.SecurityHubService;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/security")
public class SecurityHubController {
    private final SecurityHubService hub;
    private final SecurityRoleProfileRepository roleProfileRepo;
    private final UserPrivacyPrefRepository prefRepo;
    private final UserConsentLogRepository consentRepo;
    private final SecurityPrivacyRequestRepository reqRepo;
    private final SecurityPolicyRepository policyRepo;
    private final SecurityLoginEventRepository loginRepo;
    private final SecurityIncidentRecordRepository incidentRepo;
    private final SecurityBackupSnapshotRepository backupRepo;
    private final SecurityOtpCodeRepository otpRepo;
    private final AuthSessionRepository sessionRepo;
    private final AuditLogRepository auditRepo;
    private final UserRepository userRepo;
    private final CryptoService crypto;
    private final PlatformService platform;
    private final ObjectMapper om;
    private final boolean exposeLocalTokens;
    private final String jwtSecret;
    private final String sealSecret;

    public SecurityHubController(SecurityHubService hub, SecurityRoleProfileRepository roleProfileRepo,
                                 UserPrivacyPrefRepository prefRepo, UserConsentLogRepository consentRepo,
                                 SecurityPrivacyRequestRepository reqRepo, SecurityPolicyRepository policyRepo,
                                 SecurityLoginEventRepository loginRepo, SecurityIncidentRecordRepository incidentRepo,
                                 SecurityBackupSnapshotRepository backupRepo, SecurityOtpCodeRepository otpRepo,
                                 AuthSessionRepository sessionRepo, AuditLogRepository auditRepo,
                                 UserRepository userRepo, CryptoService crypto, PlatformService platform,
                                 ObjectMapper om,
                                 @Value("${app.expose-local-tokens:true}") boolean exposeLocalTokens,
                                 @Value("${app.jwt-secret:}") String jwtSecret,
                                 @Value("${app.seal-secret:}") String sealSecret) {
        this.hub = hub; this.roleProfileRepo = roleProfileRepo; this.prefRepo = prefRepo;
        this.consentRepo = consentRepo; this.reqRepo = reqRepo; this.policyRepo = policyRepo;
        this.loginRepo = loginRepo; this.incidentRepo = incidentRepo; this.backupRepo = backupRepo;
        this.otpRepo = otpRepo; this.sessionRepo = sessionRepo; this.auditRepo = auditRepo;
        this.userRepo = userRepo; this.crypto = crypto; this.platform = platform; this.om = om;
        this.exposeLocalTokens = exposeLocalTokens; this.jwtSecret = jwtSecret; this.sealSecret = sealSecret;
    }

    // ---- Summary of all 15 features filtered to caller's role permissions ----
    @GetMapping("/overview")
    public Map<String, Object> overview(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        User u = userRepo.findById(au.id()).orElseThrow();
        SecurityRoleProfile rp = roleProfileRepo.findByCode(au.role()).orElse(null);
        Map<String, String> myPerms = rp == null ? Map.of() : hub.parsePerms(rp);

        List<Map<String, Object>> features = SecurityHubService.FEATURES.stream().map(f -> {
            String lvl = "SUPER_ADMIN".equals(au.role()) ? "ADMIN" : myPerms.getOrDefault(f.code(), "NONE");
            return Map.<String, Object>of(
                    "num", f.num(), "code", f.code(), "title", f.title(),
                    "icon", f.icon(), "summary", f.summary(),
                    "defaultRoles", f.defaultRoles(), "access", lvl
            );
        }).toList();

        boolean isAdmin = hub.hasAccess(au.role(), "F15", "ADMIN") || "SUPER_ADMIN".equals(au.role());
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("role", au.role());
        res.put("isAdmin", isAdmin);
        res.put("features", features);
        res.put("twoFactorEnabled", u.isTwoFactorEnabled());
        res.put("phoneVerified", u.isPhoneVerified());
        res.put("emailVerified", u.isEmailVerified());
        res.put("activeSessions", sessionRepo.findByUserIdAndRevokedFalseOrderByCreatedAtDesc(au.id()).size());
        if (isAdmin) {
            res.put("totalUsers", userRepo.count());
            res.put("lockedUsers", userRepo.findAll().stream().filter(x -> x.getLockedUntil() != null && x.getLockedUntil().isAfter(LocalDateTime.now())).count());
            res.put("openIncidents", incidentRepo.countByStatusNot("RESOLVED"));
            res.put("backupsCount", backupRepo.count());
            res.put("auditChain", platform.verifyAuditChain());
            res.put("encryptionStatus", Map.of(
                    "passwordHash", "BCrypt (10 rounds)",
                    "bidCipher", "AES-256-GCM",
                    "jwtKeyStrong", jwtSecret.length() >= 32,
                    "sealKeyStrong", sealSecret.length() >= 32,
                    "localTokensExposed", exposeLocalTokens
            ));
        }
        return res;
    }

    // ---- F01 / F06: 2FA, Phone OTP, Lock / Unlock ----
    @PostMapping("/2fa/setup")
    public Map<String, Object> setup2fa(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        User u = userRepo.findById(au.id()).orElseThrow();
        String secret = crypto.generateTotpSecret();
        u.setTwoFactorSecretEnc(crypto.encryptText("totp|" + u.getId(), secret));
        u.setTwoFactorEnabled(false);
        userRepo.save(u);
        return Map.of("secret", secret, "message", "Add this key to Google Authenticator or Authy, then confirm the 6-digit code.");
    }

    @PostMapping("/2fa/enable")
    public Map<String, Object> enable2fa(Authentication auth, @RequestBody Map<String, String> b) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        User u = userRepo.findById(au.id()).orElseThrow();
        if (u.getTwoFactorSecretEnc() == null) throw new ApiException(HttpStatus.BAD_REQUEST, "Click Setup 2FA first.");
        String secret = crypto.decryptText("totp|" + u.getId(), u.getTwoFactorSecretEnc());
        if (!crypto.verifyTotpCode(secret, b.get("code"))) throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid 6-digit code.");
        u.setTwoFactorEnabled(true); userRepo.save(u);
        platform.audit(u.getEmail(), u.getRole().getName(), "2FA_ENABLED", "USER", u.getId(), "TOTP enabled");
        return Map.of("enabled", true);
    }

    @PostMapping("/2fa/disable")
    public Map<String, Object> disable2fa(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        User u = userRepo.findById(au.id()).orElseThrow();
        u.setTwoFactorEnabled(false); u.setTwoFactorSecretEnc(null); userRepo.save(u);
        platform.audit(u.getEmail(), u.getRole().getName(), "2FA_DISABLED", "USER", u.getId(), "TOTP disabled");
        return Map.of("enabled", false);
    }

    @PostMapping("/phone/send-otp")
    public Map<String, Object> sendOtp(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        User u = userRepo.findById(au.id()).orElseThrow();
        String code = crypto.randomDigits(6);
        SecurityOtpCode otp = new SecurityOtpCode();
        otp.setUser(u); otp.setChannel("PHONE"); otp.setCodeHash(crypto.sha256(code));
        otp.setExpiresAt(LocalDateTime.now().plusMinutes(10));
        otpRepo.save(otp);
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("ok", true);
        res.put("message", "6-digit OTP sent.");
        if (exposeLocalTokens) res.put("localOtpCode", code);
        return res;
    }

    @PostMapping("/phone/verify-otp")
    public Map<String, Object> verifyOtp(Authentication auth, @RequestBody Map<String, String> b) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        User u = userRepo.findById(au.id()).orElseThrow();
        String code = b.getOrDefault("code", "").trim();
        SecurityOtpCode otp = otpRepo.findTopByUserIdAndChannelAndCodeHashAndUsedFalseOrderByIdDesc(u.getId(), "PHONE", crypto.sha256(code))
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Invalid OTP code."));
        if (otp.getExpiresAt().isBefore(LocalDateTime.now())) throw new ApiException(HttpStatus.BAD_REQUEST, "OTP expired.");
        otp.setUsed(true); otpRepo.save(otp);
        u.setPhoneVerified(true); userRepo.save(u);
        return Map.of("phoneVerified", true);
    }

    // ---- F02: RBAC — 15 Role Permission Profiles ----
    @GetMapping("/roles")
    public List<Map<String, Object>> listRoles(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        hub.requireAccess(au.role(), "F02", "READ");
        return roleProfileRepo.findAllByOrderByIdAsc().stream().map(r -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", r.getId()); m.put("code", r.getCode());
            m.put("displayName", r.getDisplayName()); m.put("description", r.getDescription());
            m.put("orgIsolated", r.isOrgIsolated());
            m.put("perms", hub.parsePerms(r));
            return m;
        }).toList();
    }

    @PutMapping("/roles/{id}")
    @SuppressWarnings("unchecked")
    public Map<String, Object> updateRole(@PathVariable Long id, @RequestBody Map<String, Object> b, Authentication auth) throws Exception {
        AuthUser au = (AuthUser) auth.getPrincipal();
        hub.requireAccess(au.role(), "F02", "ADMIN");
        SecurityRoleProfile rp = roleProfileRepo.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Role profile not found."));
        if (b.get("perms") instanceof Map<?, ?> pm) rp.setFeaturePermsJson(om.writeValueAsString(pm));
        if (b.containsKey("orgIsolated")) rp.setOrgIsolated(Boolean.parseBoolean(String.valueOf(b.get("orgIsolated"))));
        rp.setUpdatedBy(au.email()); rp.setUpdatedAt(LocalDateTime.now());
        roleProfileRepo.save(rp);
        platform.audit(au.email(), au.role(), "RBAC_UPDATED", "ROLE_PROFILE", rp.getCode(), "Permissions updated");
        return Map.of("ok", true, "code", rp.getCode());
    }

    @PostMapping("/roles")
    public Map<String, Object> createRole(@RequestBody Map<String, String> b, Authentication auth) throws Exception {
        AuthUser au = (AuthUser) auth.getPrincipal();
        hub.requireAccess(au.role(), "F02", "ADMIN");
        String code = b.getOrDefault("code", "").trim().toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9_]", "_");
        String name = b.getOrDefault("displayName", "").trim();
        if (code.length() < 3 || name.isBlank()) throw new ApiException(HttpStatus.BAD_REQUEST, "Role code and name are required.");
        if (roleProfileRepo.findByCode(code).isPresent()) throw new ApiException(HttpStatus.CONFLICT, "Role already exists.");
        SecurityRoleProfile rp = new SecurityRoleProfile();
        rp.setCode(code); rp.setDisplayName(name); rp.setDescription(b.getOrDefault("description", "Custom role"));
        Map<String, String> base = new LinkedHashMap<>();
        for (SecurityHubService.FeatureDef f : SecurityHubService.FEATURES) base.put(f.code(), "NONE");
        rp.setFeaturePermsJson(om.writeValueAsString(base));
        rp.setUpdatedBy(au.email());
        rp = roleProfileRepo.save(rp);
        platform.audit(au.email(), au.role(), "RBAC_ROLE_CREATED", "ROLE_PROFILE", code, name);
        return Map.of("id", rp.getId(), "code", rp.getCode());
    }

    // ---- F03 / F05 / F10: Privacy, Visibility & Alert Preferences ----
    @GetMapping("/privacy")
    public UserPrivacyPref getPrivacy(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        return hub.getOrCreatePref(userRepo.findById(au.id()).orElseThrow());
    }

    @PutMapping("/privacy")
    public UserPrivacyPref savePrivacy(Authentication auth, @RequestBody Map<String, Object> b) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        UserPrivacyPref p = hub.getOrCreatePref(userRepo.findById(au.id()).orElseThrow());
        if (b.containsKey("profileVisibility")) p.setProfileVisibility(String.valueOf(b.get("profileVisibility")));
        if (b.containsKey("cvVisibility")) p.setCvVisibility(String.valueOf(b.get("cvVisibility")));
        if (b.containsKey("contactVisibility")) p.setContactVisibility(String.valueOf(b.get("contactVisibility")));
        if (b.containsKey("hideSalary")) p.setHideSalary(bool(b.get("hideSalary")));
        if (b.containsKey("alertLogin")) p.setAlertLogin(bool(b.get("alertLogin")));
        if (b.containsKey("alertPassword")) p.setAlertPassword(bool(b.get("alertPassword")));
        if (b.containsKey("alertNewDevice")) p.setAlertNewDevice(bool(b.get("alertNewDevice")));
        if (b.containsKey("alertUnauthorized")) p.setAlertUnauthorized(bool(b.get("alertUnauthorized")));
        p.setUpdatedAt(LocalDateTime.now());
        p = prefRepo.save(p);
        platform.audit(au.email(), au.role(), "PRIVACY_UPDATED", "USER", au.id(), "Visibility/alert prefs updated");
        return p;
    }

    // ---- F07: Sessions & Login History ----
    @GetMapping("/sessions/all")
    public List<Map<String, Object>> allSessions(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        hub.requireAccess(au.role(), "F07", "ADMIN");
        return sessionRepo.findByRevokedFalseOrderByCreatedAtDesc().stream()
                .filter(s -> s.getExpiresAt().isAfter(LocalDateTime.now()))
                .map(s -> Map.<String, Object>of(
                        "jti", s.getTokenJti(), "email", s.getUser().getEmail(), "role", s.getUser().getRole().getName(),
                        "device", Objects.toString(s.getDeviceInfo(), "Browser"), "ip", Objects.toString(s.getIpAddress(), "—"),
                        "current", s.getTokenJti().equals(au.jti())
                )).toList();
    }

    @DeleteMapping("/sessions/{jti}")
    public Map<String, Object> revokeSession(@PathVariable String jti, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        AuthSession s = sessionRepo.findById(jti).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Session not found."));
        if (!s.getUser().getId().equals(au.id())) hub.requireAccess(au.role(), "F07", "ADMIN");
        s.setRevoked(true); sessionRepo.save(s);
        return Map.of("revoked", true);
    }

    @PostMapping("/sessions/revoke-all")
    public Map<String, Object> revokeAll(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        int n = 0;
        for (AuthSession s : sessionRepo.findByUserId(au.id())) {
            if (!s.isRevoked()) { s.setRevoked(true); sessionRepo.save(s); n++; }
        }
        return Map.of("revoked", n);
    }

    @GetMapping("/logins")
    public List<SecurityLoginEvent> logins(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        return hub.hasAccess(au.role(), "F09", "READ")
                ? loginRepo.findTop100ByOrderByCreatedAtDesc()
                : loginRepo.findTop50ByUserIdOrderByCreatedAtDesc(au.id());
    }

    // ---- F06: Admin Lock / Unlock ----
    @PostMapping("/users/{id}/lock")
    public Map<String, Object> lockUser(@PathVariable Long id, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        hub.requireAccess(au.role(), "F06", "ADMIN");
        if (au.id().equals(id)) throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot lock your own account.");
        User u = userRepo.findById(id).orElseThrow();
        u.setLockedUntil(LocalDateTime.now().plusMinutes(hub.getPolicy().getLockoutMinutes()));
        userRepo.save(u);
        sessionRepo.findByUserId(id).forEach(s -> { s.setRevoked(true); sessionRepo.save(s); });
        platform.audit(au.email(), au.role(), "USER_LOCKED", "USER", id, u.getEmail());
        return Map.of("locked", true);
    }

    @PostMapping("/users/{id}/unlock")
    public Map<String, Object> unlockUser(@PathVariable Long id, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        hub.requireAccess(au.role(), "F06", "ADMIN");
        User u = userRepo.findById(id).orElseThrow();
        u.setFailedAttempts(0); u.setLockedUntil(null); userRepo.save(u);
        platform.audit(au.email(), au.role(), "USER_UNLOCKED", "USER", id, u.getEmail());
        return Map.of("unlocked", true);
    }

    // ---- F09: Audit Logs & Export ----
    @GetMapping("/audit")
    public List<AuditLog> auditLogs(Authentication auth, @RequestParam(required = false) String q) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        hub.requireAccess(au.role(), "F09", "READ");
        return auditRepo.findTop100ByOrderByIdDesc().stream()
                .filter(a -> q == null || q.isBlank() || (Objects.toString(a.getActorEmail(), "") + " " + a.getAction() + " " + Objects.toString(a.getDetails(), "")).toLowerCase().contains(q.toLowerCase()))
                .toList();
    }

    @GetMapping("/audit/export")
    public ResponseEntity<byte[]> exportAudit(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        hub.requireAccess(au.role(), "F09", "READ");
        StringBuilder sb = new StringBuilder("ID,Time,Actor,Role,Action,Entity,Details,Hash\n");
        for (AuditLog a : auditRepo.findTop100ByOrderByIdDesc()) {
            sb.append(a.getId()).append(',').append(csv(a.getCreatedAt().toString())).append(',')
                    .append(csv(a.getActorEmail())).append(',').append(csv(a.getActorRole())).append(',')
                    .append(csv(a.getAction())).append(',').append(csv(a.getEntityType())).append(',')
                    .append(csv(a.getDetails())).append(',').append(csv(a.getEntryHash())).append('\n');
        }
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"mereb-audit-logs.csv\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(sb.toString().getBytes(StandardCharsets.UTF_8));
    }

    // ---- F12: Consent & Privacy Requests ----
    @GetMapping("/consents")
    public List<UserConsentLog> myConsents(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        return consentRepo.findByUserIdOrderByRecordedAtDesc(au.id());
    }

    @PostMapping("/consents")
    public UserConsentLog saveConsent(Authentication auth, @RequestBody Map<String, Object> b, HttpServletRequest req) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        User u = userRepo.findById(au.id()).orElseThrow();
        UserConsentLog c = new UserConsentLog();
        c.setUser(u);
        c.setConsentType(String.valueOf(b.getOrDefault("consentType", "PRIVACY_POLICY")).toUpperCase(Locale.ROOT));
        c.setAccepted(!b.containsKey("accepted") || bool(b.get("accepted")));
        c.setIpAddress(hub.clientIp(req));
        c = consentRepo.save(c);
        platform.audit(au.email(), au.role(), c.isAccepted() ? "CONSENT_ACCEPTED" : "CONSENT_WITHDRAWN", "CONSENT", c.getId(), c.getConsentType());
        return c;
    }

    @GetMapping("/requests")
    public List<Map<String, Object>> requests(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        List<SecurityPrivacyRequest> list = hub.hasAccess(au.role(), "F12", "ADMIN")
                ? reqRepo.findAllByOrderByCreatedAtDesc() : reqRepo.findByUserIdOrderByCreatedAtDesc(au.id());
        return list.stream().map(r -> Map.<String, Object>of(
                "id", r.getId(), "email", r.getUser().getEmail(), "requestType", r.getRequestType(),
                "details", Objects.toString(r.getDetails(), ""), "status", r.getStatus(), "createdAt", r.getCreatedAt().toString()
        )).toList();
    }

    @PostMapping("/requests")
    public Map<String, Object> createRequest(Authentication auth, @RequestBody Map<String, String> b) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        User u = userRepo.findById(au.id()).orElseThrow();
        SecurityPrivacyRequest r = new SecurityPrivacyRequest();
        r.setUser(u); r.setRequestType(b.getOrDefault("requestType", "CORRECTION").toUpperCase(Locale.ROOT));
        r.setDetails(b.getOrDefault("details", ""));
        r = reqRepo.save(r);
        platform.audit(au.email(), au.role(), "PRIVACY_REQUEST", "REQUEST", r.getId(), r.getRequestType());
        return Map.of("id", r.getId(), "status", r.getStatus());
    }

    @PatchMapping("/requests/{id}")
    public Map<String, Object> updateRequest(@PathVariable Long id, @RequestBody Map<String, String> b, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        hub.requireAccess(au.role(), "F12", "ADMIN");
        SecurityPrivacyRequest r = reqRepo.findById(id).orElseThrow();
        r.setStatus(b.getOrDefault("status", "COMPLETED").toUpperCase(Locale.ROOT));
        r.setHandledBy(au.email()); reqRepo.save(r);
        return Map.of("id", r.getId(), "status", r.getStatus());
    }

    // ---- F13: Encrypted Backups & Disaster Recovery ----
    @GetMapping("/backups")
    public List<SecurityBackupSnapshot> backups(Authentication auth) {
        hub.requireAccess(((AuthUser) auth.getPrincipal()).role(), "F13", "ADMIN");
        return backupRepo.findAllByOrderByCreatedAtDesc();
    }

    @PostMapping("/backups")
    public SecurityBackupSnapshot createBackup(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        hub.requireAccess(au.role(), "F13", "ADMIN");
        return hub.createEncryptedBackup(au.email(), au.role());
    }

    @PostMapping("/backups/{id}/verify")
    public Map<String, Object> verifyBackup(@PathVariable Long id, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        hub.requireAccess(au.role(), "F13", "ADMIN");
        return hub.verifyBackup(id, au.email(), au.role());
    }

    @GetMapping("/backups/{id}/download")
    public ResponseEntity<byte[]> downloadBackup(@PathVariable Long id, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        hub.requireAccess(au.role(), "F13", "ADMIN");
        SecurityBackupSnapshot snap = backupRepo.findById(id).orElseThrow();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + snap.getFileName() + "\"")
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(hub.readBackupBytes(id));
    }

    @DeleteMapping("/backups/{id}")
    public Map<String, Object> deleteBackup(@PathVariable Long id, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        hub.requireAccess(au.role(), "F13", "ADMIN");
        hub.deleteBackup(id, au.email(), au.role());
        return Map.of("deleted", true);
    }

    // ---- F14: Security Incidents & Threats ----
    @GetMapping("/incidents")
    public List<SecurityIncidentRecord> incidents(Authentication auth) {
        hub.requireAccess(((AuthUser) auth.getPrincipal()).role(), "F14", "READ");
        return incidentRepo.findAllByOrderByCreatedAtDesc();
    }

    @PostMapping("/incidents")
    public SecurityIncidentRecord createIncident(@RequestBody Map<String, String> b, Authentication auth, HttpServletRequest req) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        String title = b.getOrDefault("title", "").trim();
        if (title.isBlank()) throw new ApiException(HttpStatus.BAD_REQUEST, "Incident title is required.");
        SecurityIncidentRecord rec = hub.reportIncident(title, b.get("severity"), b.get("affectedEmail"),
                hub.clientIp(req), b.get("details"), au.email());
        platform.audit(au.email(), au.role(), "INCIDENT_REPORTED", "INCIDENT", rec.getId(), title);
        return rec;
    }

    @PatchMapping("/incidents/{id}")
    public SecurityIncidentRecord updateIncident(@PathVariable Long id, @RequestBody Map<String, String> b, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        hub.requireAccess(au.role(), "F14", "ADMIN");
        SecurityIncidentRecord r = incidentRepo.findById(id).orElseThrow();
        if (b.containsKey("status")) {
            r.setStatus(b.get("status").toUpperCase(Locale.ROOT));
            if ("RESOLVED".equals(r.getStatus())) r.setResolvedAt(LocalDateTime.now());
        }
        return incidentRepo.save(r);
    }

    // ---- F15: Global Security Policy Configuration ----
    @GetMapping("/policy")
    public SecurityPolicy getPolicy(Authentication auth) {
        hub.requireAccess(((AuthUser) auth.getPrincipal()).role(), "F15", "READ");
        return hub.getPolicy();
    }

    @PutMapping("/policy")
    public SecurityPolicy updatePolicy(@RequestBody Map<String, Object> b, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        hub.requireAccess(au.role(), "F15", "ADMIN");
        SecurityPolicy p = hub.getPolicy();
        if (b.containsKey("maxLoginAttempts")) p.setMaxLoginAttempts(clamp(b.get("maxLoginAttempts"), 2, 20));
        if (b.containsKey("lockoutMinutes")) p.setLockoutMinutes(clamp(b.get("lockoutMinutes"), 1, 1440));
        if (b.containsKey("minPasswordLength")) p.setMinPasswordLength(clamp(b.get("minPasswordLength"), 6, 32));
        if (b.containsKey("requireStrongPassword")) p.setRequireStrongPassword(bool(b.get("requireStrongPassword")));
        if (b.containsKey("sessionTimeoutHours")) p.setSessionTimeoutHours(clamp(b.get("sessionTimeoutHours"), 1, 168));
        if (b.containsKey("rateLimitPerMin")) p.setRateLimitPerMin(clamp(b.get("rateLimitPerMin"), 30, 5000));
        if (b.containsKey("ipAllowlist")) p.setIpAllowlist(String.valueOf(b.get("ipAllowlist")));
        if (b.containsKey("ipBlocklist")) p.setIpBlocklist(String.valueOf(b.get("ipBlocklist")));
        if (b.containsKey("twoFactorRequiredAdmin")) p.setTwoFactorRequiredAdmin(bool(b.get("twoFactorRequiredAdmin")));
        if (b.containsKey("autoBackupEnabled")) p.setAutoBackupEnabled(bool(b.get("autoBackupEnabled")));
        if (b.containsKey("dataRetentionDays")) p.setDataRetentionDays(clamp(b.get("dataRetentionDays"), 30, 3650));
        p.setUpdatedBy(au.email()); p.setUpdatedAt(LocalDateTime.now());
        p = policyRepo.save(p);
        platform.audit(au.email(), au.role(), "SECURITY_POLICY_UPDATED", "POLICY", 1, "minPw=" + p.getMinPasswordLength() + ", maxFail=" + p.getMaxLoginAttempts());
        return p;
    }

    private boolean bool(Object v) { return (v instanceof Boolean b) ? b : "true".equalsIgnoreCase(String.valueOf(v)); }
    private int clamp(Object v, int min, int max) {
        try { return Math.max(min, Math.min(max, Integer.parseInt(String.valueOf(v)))); }
        catch (Exception e) { return min; }
    }
    private String csv(String s) { return "\"" + Objects.toString(s, "").replace("\"", "\"\"") + "\""; }
}
