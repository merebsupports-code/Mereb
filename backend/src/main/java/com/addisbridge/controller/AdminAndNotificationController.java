package com.addisbridge.controller;

import com.addisbridge.entity.*;
import com.addisbridge.exception.GlobalExceptionHandler.ApiException;
import com.addisbridge.repository.*;
import com.addisbridge.security.AuthUser;
import com.addisbridge.service.CloudStorageService;
import com.addisbridge.service.PlatformService;
import jakarta.persistence.EntityManager;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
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
    private final CloudStorageService cloudStorage;
    private final EntityManager em;

    public AdminAndNotificationController(UserRepository userRepo, UserProfileRepository profileRepo,
                                          RoleRepository roleRepo, NotificationRepository notifRepo,
                                          AuditLogRepository auditRepo, AuthSessionRepository sessionRepo,
                                          PasswordEncoder encoder, PlatformService platform,
                                          CloudStorageService cloudStorage, EntityManager em) {
        this.userRepo = userRepo; this.profileRepo = profileRepo; this.roleRepo = roleRepo;
        this.notifRepo = notifRepo; this.auditRepo = auditRepo; this.sessionRepo = sessionRepo;
        this.encoder = encoder; this.platform = platform;
        this.cloudStorage = cloudStorage; this.em = em;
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

    @DeleteMapping("/admin/users/{id}")
    @Transactional
    public Map<String, Object> deleteUser(@PathVariable Long id, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        if (au.id().equals(id)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You cannot delete your own administrator account.");
        }
        User u = userRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));

        if ("SUPER_ADMIN".equals(u.getRole().getName())) {
            long adminCount = userRepo.findAll().stream()
                    .filter(x -> x.getRole() != null && "SUPER_ADMIN".equals(x.getRole().getName()))
                    .count();
            if (adminCount <= 1) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot delete the last Super Administrator account.");
            }
        }

        // Block deletion when user owns core business/procurement records so audit & award history stay intact.
        List<String> blockers = new ArrayList<>();
        if (countBy("SELECT COUNT(j) FROM Job j WHERE j.postedBy.id = :uid", id) > 0) blockers.add("job postings");
        if (countBy("SELECT COUNT(t) FROM Tender t WHERE t.createdBy.id = :uid", id) > 0) blockers.add("tenders");
        if (countBy("SELECT COUNT(e) FROM Employee e WHERE e.user.id = :uid OR e.employer.id = :uid", id) > 0) blockers.add("employee/contract records");
        if (countBy("SELECT COUNT(a) FROM BidAward a WHERE a.winner.id = :uid", id) > 0) blockers.add("tender awards");
        if (countBy("SELECT COUNT(b) FROM Bid b WHERE b.bidder.id = :uid AND b.status = 'AWARDED'", id) > 0) blockers.add("awarded bids");
        if (!blockers.isEmpty()) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "Cannot delete user with existing " + String.join(", ", blockers) + ". Suspend the account instead.");
        }

        String deletedEmail = u.getEmail();
        String deletedRole = u.getRole().getName();

        // Remove any user-owned Telegram Cloud Storage files first (activity logs remain preserved).
        List<Long> fileIds = em.createQuery("SELECT f.id FROM StoredFile f WHERE f.owner.id = :uid", Long.class)
                .setParameter("uid", id).getResultList();
        for (Long fileId : fileIds) {
            cloudStorage.deleteFileQuietly(fileId, au);
        }

        // Delete dependent records explicitly so deletion works on both H2 and MySQL.
        em.createQuery("DELETE FROM UserPrivacyPref p WHERE p.user.id = :uid").setParameter("uid", id).executeUpdate();
        em.createQuery("DELETE FROM UserConsentLog c WHERE c.user.id = :uid").setParameter("uid", id).executeUpdate();
        em.createQuery("DELETE FROM SecurityPrivacyRequest r WHERE r.user.id = :uid").setParameter("uid", id).executeUpdate();
        em.createQuery("DELETE FROM SecurityOtpCode o WHERE o.user.id = :uid").setParameter("uid", id).executeUpdate();
        em.createQuery("DELETE FROM BidEvaluation e WHERE e.evaluator.id = :uid OR e.bid.bidder.id = :uid").setParameter("uid", id).executeUpdate();
        em.createQuery("DELETE FROM EvaluationCommittee c WHERE c.evaluator.id = :uid").setParameter("uid", id).executeUpdate();
        em.createQuery("DELETE FROM Bid b WHERE b.bidder.id = :uid").setParameter("uid", id).executeUpdate();
        em.createQuery("DELETE FROM JobApplication a WHERE a.applicant.id = :uid").setParameter("uid", id).executeUpdate();
        em.createQuery("DELETE FROM Notification n WHERE n.user.id = :uid").setParameter("uid", id).executeUpdate();
        em.createQuery("DELETE FROM AuthSession s WHERE s.user.id = :uid").setParameter("uid", id).executeUpdate();
        em.createQuery("DELETE FROM PasswordResetToken p WHERE p.user.id = :uid").setParameter("uid", id).executeUpdate();
        em.createQuery("DELETE FROM EmailVerificationToken t WHERE t.user.id = :uid").setParameter("uid", id).executeUpdate();
        em.createQuery("DELETE FROM UserProfile p WHERE p.user.id = :uid").setParameter("uid", id).executeUpdate();
        em.createQuery("DELETE FROM Employer e WHERE e.user.id = :uid").setParameter("uid", id).executeUpdate();
        em.createQuery("DELETE FROM JobSeeker s WHERE s.user.id = :uid").setParameter("uid", id).executeUpdate();
        em.createQuery("DELETE FROM Agency a WHERE a.user.id = :uid").setParameter("uid", id).executeUpdate();
        em.createQuery("DELETE FROM Institution i WHERE i.user.id = :uid").setParameter("uid", id).executeUpdate();
        em.createQuery("DELETE FROM Supplier s WHERE s.user.id = :uid").setParameter("uid", id).executeUpdate();
        em.createQuery("DELETE FROM Contractor c WHERE c.user.id = :uid").setParameter("uid", id).executeUpdate();
        em.flush();

        userRepo.delete(u);
        platform.audit(au.email(), au.role(), "ADMIN_USER_DELETED", "USER", id,
                "Deleted " + deletedEmail + " (" + deletedRole + ")");
        return Map.of("deleted", true, "id", id, "email", deletedEmail);
    }

    private long countBy(String jpql, Long userId) {
        return em.createQuery(jpql, Long.class).setParameter("uid", userId).getSingleResult();
    }

    @GetMapping("/admin/audit-logs")
    public List<AuditLog> auditLogs() { return auditRepo.findTop100ByOrderByIdDesc(); }

    @GetMapping("/admin/audit-logs/verify")
    public Map<String, Object> verifyAudit() { return platform.verifyAuditChain(); }
}
