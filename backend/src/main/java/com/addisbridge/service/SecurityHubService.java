package com.addisbridge.service;

import com.addisbridge.entity.*;
import com.addisbridge.exception.GlobalExceptionHandler.ApiException;
import com.addisbridge.repository.*;
import com.addisbridge.security.CryptoService;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class SecurityHubService {
    public record FeatureDef(int num, String code, String title, String icon, String summary, String defaultRoles) {}

    public static final List<FeatureDef> FEATURES = List.of(
            new FeatureDef(1, "F01", "User Authentication & Login Security", "bi-shield-lock", "Secure login, 2FA, OTP, email verify & lockout limits.", "All users, System Admin"),
            new FeatureDef(2, "F02", "Role-Based Access Control (RBAC)", "bi-diagram-3", "Manage all 15 role permission profiles & custom rules.", "Super Admin, System Admin"),
            new FeatureDef(3, "F03", "Personal Data Privacy", "bi-eye-slash", "Control profile, CV, and contact visibility & consent.", "Job Seeker, Employee, Employer, Agency, Admin"),
            new FeatureDef(4, "F04", "E-Bidding Confidentiality & Security", "bi-lock-fill", "AES-256-GCM sealed bids, deadlines & safe opening.", "Supplier, Procurement, Committee, Evaluator, Auditor, Admin"),
            new FeatureDef(5, "F05", "Employment & Recruitment Protection", "bi-file-earmark-lock", "Protect CVs, salaries, interviews & contracts.", "Job Seeker, Employee, HR Manager, Employer, Agency"),
            new FeatureDef(6, "F06", "Password & Account Management", "bi-key", "Password policy, recovery, lock & unlock accounts.", "All users, System Admin"),
            new FeatureDef(7, "F07", "Session & Device Management", "bi-laptop", "View active devices, revoke sessions & logout all.", "All users, System Admin"),
            new FeatureDef(8, "F08", "Data Encryption & Secure Storage", "bi-hdd-lock", "AES-256-GCM & BCrypt encryption status & key checks.", "System Admin, Database Admin"),
            new FeatureDef(9, "F09", "Audit Logs & Activity Monitoring", "bi-journal-check", "SHA-256 tamper-evident logs & CSV export.", "Super Admin, System Admin, Auditor"),
            new FeatureDef(10, "F10", "Security Alerts & Notifications", "bi-bell", "Login, password, new device & incident alerts.", "All users, System Admin, Super Admin"),
            new FeatureDef(11, "F11", "API & Application Security", "bi-shield-check", "JWT auth, rate limits, WAF, CORS & upload validation.", "System Admin, Authorized Services"),
            new FeatureDef(12, "F12", "User Consent & Privacy Policy", "bi-file-earmark-text", "Privacy policy acceptance, history & requests.", "All users, Super Admin, System Admin"),
            new FeatureDef(13, "F13", "Backup & Disaster Recovery", "bi-archive", "Encrypted database backups, checksum & restore check.", "Super Admin, System Admin, Database Admin"),
            new FeatureDef(14, "F14", "Security Incident & Threat Management", "bi-exclamation-triangle", "Track, investigate, suspend & resolve incidents.", "Super Admin, System Admin, Security Officer, Auditor"),
            new FeatureDef(15, "F15", "Security Configuration & Admin", "bi-sliders", "Global rules, IP restrictions & session timeout.", "Super Admin, System Admin")
    );

    private static final Map<String, Integer> LEVEL_RANK = Map.of("NONE", 0, "READ", 1, "WRITE", 2, "ADMIN", 3);

    private final SecurityRoleProfileRepository roleProfileRepo;
    private final UserPrivacyPrefRepository prefRepo;
    private final SecurityPolicyRepository policyRepo;
    private final SecurityLoginEventRepository loginRepo;
    private final SecurityIncidentRecordRepository incidentRepo;
    private final SecurityBackupSnapshotRepository backupRepo;
    private final UserRepository userRepo;
    private final AuditLogRepository auditRepo;
    private final JobRepository jobRepo;
    private final TenderRepository tenderRepo;
    private final BidRepository bidRepo;
    private final CryptoService crypto;
    private final PlatformService platform;
    private final ObjectMapper om;
    private final Path backupDir;

    public SecurityHubService(SecurityRoleProfileRepository roleProfileRepo, UserPrivacyPrefRepository prefRepo,
                              SecurityPolicyRepository policyRepo, SecurityLoginEventRepository loginRepo,
                              SecurityIncidentRecordRepository incidentRepo, SecurityBackupSnapshotRepository backupRepo,
                              UserRepository userRepo, AuditLogRepository auditRepo,
                              JobRepository jobRepo, TenderRepository tenderRepo, BidRepository bidRepo,
                              CryptoService crypto, PlatformService platform, ObjectMapper om,
                              @Value("${app.upload-dir}") String uploadDir) {
        this.roleProfileRepo = roleProfileRepo; this.prefRepo = prefRepo; this.policyRepo = policyRepo;
        this.loginRepo = loginRepo; this.incidentRepo = incidentRepo; this.backupRepo = backupRepo;
        this.userRepo = userRepo; this.auditRepo = auditRepo; this.jobRepo = jobRepo;
        this.tenderRepo = tenderRepo; this.bidRepo = bidRepo; this.crypto = crypto;
        this.platform = platform; this.om = om;
        this.backupDir = Path.of(uploadDir).toAbsolutePath().normalize().resolve("backups");
        try { Files.createDirectories(this.backupDir); } catch (Exception e) { throw new IllegalStateException(e); }
    }

    public void seedRoleProfiles() {
        List<Object[]> specs = List.of(
                new Object[]{"SUPER_ADMIN", "Super Administrator", "Full system-wide security and configuration authority.", false, all("ADMIN")},
                new Object[]{"SYSTEM_ADMIN", "System Administrator", "Manages users, permissions, security settings & operations.", false, perms("F01:ADMIN,F02:ADMIN,F03:WRITE,F04:READ,F05:READ,F06:ADMIN,F07:ADMIN,F08:ADMIN,F09:ADMIN,F10:ADMIN,F11:ADMIN,F12:ADMIN,F13:ADMIN,F14:ADMIN,F15:ADMIN")},
                new Object[]{"SECURITY_OFFICER", "Security Officer", "Monitors security threats and investigates incidents.", false, perms("F01:READ,F07:WRITE,F09:READ,F10:WRITE,F14:ADMIN")},
                new Object[]{"AUDITOR", "Auditor", "Read-only review of audit logs, compliance & activities.", false, perms("F04:READ,F09:READ,F10:READ,F14:READ")},
                new Object[]{"GOVERNMENT_INSTITUTION", "Government Institution", "Manages authorized organizational & procurement info.", true, perms("F01:WRITE,F04:WRITE,F06:WRITE,F07:WRITE,F10:READ,F12:WRITE")},
                new Object[]{"EMPLOYER", "Employer / Organization", "Manages recruitment and employment information.", true, perms("F01:WRITE,F03:WRITE,F05:WRITE,F06:WRITE,F07:WRITE,F10:READ,F12:WRITE")},
                new Object[]{"RECRUITMENT_AGENCY", "Recruitment Agency", "Manages authorized recruitment & candidate info.", true, perms("F01:WRITE,F03:WRITE,F05:WRITE,F06:WRITE,F07:WRITE,F10:READ,F12:WRITE")},
                new Object[]{"HR_MANAGER", "HR Manager", "Manages employee records, recruitment & contracts.", true, perms("F01:WRITE,F05:ADMIN,F06:WRITE,F07:WRITE,F10:READ,F12:WRITE")},
                new Object[]{"PROCUREMENT_OFFICER", "Procurement Officer", "Manages tender publication & bid administration.", true, perms("F01:WRITE,F04:ADMIN,F06:WRITE,F07:WRITE,F10:READ,F12:WRITE")},
                new Object[]{"TENDER_COMMITTEE_MEMBER", "Tender Committee Member", "Accesses authorized tender evaluation activities.", true, perms("F01:WRITE,F04:WRITE,F06:WRITE,F07:WRITE,F10:READ,F12:WRITE")},
                new Object[]{"BID_EVALUATOR", "Bid Evaluator", "Evaluates assigned bids after authorized opening.", true, perms("F01:WRITE,F04:WRITE,F06:WRITE,F07:WRITE,F10:READ,F12:WRITE")},
                new Object[]{"EVALUATION_COMMITTEE", "Evaluation Committee", "Active evaluator role (maps to committee & evaluator).", true, perms("F01:WRITE,F04:WRITE,F06:WRITE,F07:WRITE,F10:READ,F12:WRITE")},
                new Object[]{"SUPPLIER", "Supplier / Contractor", "Manages supplier profile, sealed bids & documents.", true, perms("F01:WRITE,F04:WRITE,F06:WRITE,F07:WRITE,F10:READ,F12:WRITE")},
                new Object[]{"JOB_SEEKER", "Job Seeker", "Manages profile, CV, applications & privacy settings.", true, perms("F01:WRITE,F03:WRITE,F05:WRITE,F06:WRITE,F07:WRITE,F10:READ,F12:WRITE")},
                new Object[]{"EMPLOYEE", "Employee", "Manages personal employment info & account privacy.", true, perms("F01:WRITE,F03:WRITE,F05:READ,F06:WRITE,F07:WRITE,F10:READ,F12:WRITE")},
                new Object[]{"DATABASE_ADMIN", "Database Administrator", "Manages backups, restoration & DB security only.", false, perms("F01:WRITE,F06:WRITE,F07:WRITE,F08:ADMIN,F10:READ,F13:ADMIN")}
        );
        for (Object[] sp : specs) {
            String code = (String) sp[0];
            if (roleProfileRepo.findByCode(code).isPresent()) continue;
            SecurityRoleProfile rp = new SecurityRoleProfile();
            rp.setCode(code);
            rp.setDisplayName((String) sp[1]);
            rp.setDescription((String) sp[2]);
            rp.setOrgIsolated((boolean) sp[3]);
            try { rp.setFeaturePermsJson(om.writeValueAsString(sp[4])); } catch (Exception ignored) {}
            roleProfileRepo.save(rp);
        }
    }

    private Map<String, String> all(String level) {
        Map<String, String> m = new LinkedHashMap<>();
        for (FeatureDef f : FEATURES) m.put(f.code(), level);
        return m;
    }

    private Map<String, String> perms(String spec) {
        Map<String, String> m = all("NONE");
        for (String pair : spec.split(",")) {
            String[] kv = pair.split(":");
            if (kv.length == 2) m.put(kv[0].trim(), kv[1].trim());
        }
        return m;
    }

    @SuppressWarnings("unchecked")
    public Map<String, String> parsePerms(SecurityRoleProfile rp) {
        try { return om.readValue(rp.getFeaturePermsJson(), LinkedHashMap.class); }
        catch (Exception e) { return all("NONE"); }
    }

    public boolean hasAccess(String roleCode, String featureCode, String minLevel) {
        if ("SUPER_ADMIN".equals(roleCode)) return true;
        SecurityRoleProfile rp = roleProfileRepo.findByCode(roleCode).orElse(null);
        if (rp == null) return false;
        String actual = parsePerms(rp).getOrDefault(featureCode, "NONE");
        return LEVEL_RANK.getOrDefault(actual, 0) >= LEVEL_RANK.getOrDefault(minLevel, 1);
    }

    public void requireAccess(String roleCode, String featureCode, String minLevel) {
        if (!hasAccess(roleCode, featureCode, minLevel)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Your role does not have permission for " + featureCode + " (" + minLevel + ").");
        }
    }

    public SecurityPolicy getPolicy() {
        return policyRepo.findById(1L).orElseGet(() -> {
            SecurityPolicy p = new SecurityPolicy();
            p.setId(1L);
            return policyRepo.save(p);
        });
    }

    public UserPrivacyPref getOrCreatePref(User u) {
        return prefRepo.findByUserId(u.getId()).orElseGet(() -> {
            UserPrivacyPref p = new UserPrivacyPref();
            p.setUser(u);
            return prefRepo.save(p);
        });
    }

    public String clientIp(HttpServletRequest req) {
        if (req == null) return "local";
        String xff = req.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) return xff.split(",")[0].trim();
        return Objects.toString(req.getRemoteAddr(), "local");
    }

    public String shortDevice(String ua) {
        if (ua == null || ua.isBlank()) return "Web Browser";
        String s = ua.toLowerCase(Locale.ROOT);
        String os = s.contains("windows") ? "Windows" : s.contains("mac") ? "macOS" : s.contains("android") ? "Android"
                : s.contains("iphone") || s.contains("ipad") ? "iOS" : s.contains("linux") ? "Linux" : "Device";
        String br = s.contains("edg") ? "Edge" : s.contains("chrome") ? "Chrome" : s.contains("firefox") ? "Firefox"
                : s.contains("safari") ? "Safari" : "Browser";
        return br + " on " + os;
    }

    public void logLogin(Long userId, String identifier, String ip, String ua, String status, boolean suspicious, String note) {
        SecurityLoginEvent e = new SecurityLoginEvent();
        e.setUserId(userId); e.setIdentifier(identifier); e.setIpAddress(ip);
        e.setDeviceName(shortDevice(ua)); e.setStatus(status); e.setSuspicious(suspicious); e.setNote(note);
        loginRepo.save(e);
    }

    public SecurityIncidentRecord reportIncident(String title, String severity, String email, String ip, String details, String reportedBy) {
        SecurityIncidentRecord r = new SecurityIncidentRecord();
        r.setTitle(title); r.setSeverity(severity == null ? "MEDIUM" : severity.toUpperCase(Locale.ROOT));
        r.setAffectedEmail(email); r.setIpAddress(ip); r.setDetails(details);
        r.setReportedBy(reportedBy == null ? "SYSTEM" : reportedBy);
        return incidentRepo.save(r);
    }

    public SecurityBackupSnapshot createEncryptedBackup(String actorEmail, String actorRole) {
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("exportedAt", LocalDateTime.now().toString());
            payload.put("usersCount", userRepo.count());
            payload.put("jobsCount", jobRepo.count());
            payload.put("tendersCount", tenderRepo.count());
            payload.put("bidsCount", bidRepo.count());
            payload.put("auditEntries", auditRepo.count());
            payload.put("roleProfiles", roleProfileRepo.findAllByOrderByIdAsc().stream().map(r -> Map.of("code", r.getCode(), "perms", parsePerms(r))).toList());
            payload.put("policy", getPolicy());

            byte[] encrypted = crypto.encryptBytes("backup", om.writeValueAsBytes(payload));
            String code = "BKP-" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss")) + "-" + (100 + new Random().nextInt(899));
            String file = code + ".enc";
            Files.write(backupDir.resolve(file), encrypted);

            SecurityBackupSnapshot snap = new SecurityBackupSnapshot();
            snap.setBackupCode(code); snap.setFileName(file);
            snap.setSizeBytes(encrypted.length); snap.setChecksumSha256(crypto.sha256Hex(encrypted));
            snap.setEncrypted(true); snap.setStatus("COMPLETED"); snap.setCreatedBy(actorEmail);
            snap = backupRepo.save(snap);
            platform.audit(actorEmail, actorRole, "BACKUP_CREATED", "BACKUP", snap.getId(), code + " (AES-256-GCM)");
            return snap;
        } catch (Exception e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Backup failed: " + e.getMessage());
        }
    }

    public Map<String, Object> verifyBackup(Long id, String actorEmail, String actorRole) {
        SecurityBackupSnapshot snap = backupRepo.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Backup not found."));
        try {
            byte[] bytes = Files.readAllBytes(resolveBackup(snap.getFileName()));
            boolean hashOk = crypto.sha256Hex(bytes).equals(snap.getChecksumSha256());
            boolean decryptOk = hashOk && om.readTree(crypto.decryptBytes("backup", bytes)).has("exportedAt");
            snap.setStatus(hashOk && decryptOk ? "VERIFIED" : "FAILED");
            backupRepo.save(snap);
            platform.audit(actorEmail, actorRole, "BACKUP_VERIFIED", "BACKUP", id, snap.getBackupCode() + " valid=" + (hashOk && decryptOk));
            return Map.of("valid", hashOk && decryptOk, "backupCode", snap.getBackupCode(), "status", snap.getStatus());
        } catch (Exception e) {
            snap.setStatus("FAILED"); backupRepo.save(snap);
            return Map.of("valid", false, "backupCode", snap.getBackupCode(), "error", e.getMessage());
        }
    }

    public byte[] readBackupBytes(Long id) {
        SecurityBackupSnapshot snap = backupRepo.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Backup not found."));
        try { return Files.readAllBytes(resolveBackup(snap.getFileName())); }
        catch (Exception e) { throw new ApiException(HttpStatus.NOT_FOUND, "Backup file missing."); }
    }

    public void deleteBackup(Long id, String actorEmail, String actorRole) {
        SecurityBackupSnapshot snap = backupRepo.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Backup not found."));
        try { Files.deleteIfExists(resolveBackup(snap.getFileName())); } catch (Exception ignored) {}
        backupRepo.delete(snap);
        platform.audit(actorEmail, actorRole, "BACKUP_DELETED", "BACKUP", id, snap.getBackupCode());
    }

    private Path resolveBackup(String name) {
        Path p = backupDir.resolve(name).normalize();
        if (!p.startsWith(backupDir) || !Files.exists(p)) throw new ApiException(HttpStatus.NOT_FOUND, "Backup file not found.");
        return p;
    }
}
