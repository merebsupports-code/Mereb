package com.addisbridge.controller;

import com.addisbridge.entity.*;
import com.addisbridge.exception.GlobalExceptionHandler.ApiException;
import com.addisbridge.repository.*;
import com.addisbridge.security.AuthUser;
import com.addisbridge.security.CryptoService;
import com.addisbridge.service.CloudStorageService;
import com.addisbridge.service.PlatformService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private static final Set<String> SELF_ROLES = Set.of(
            "JOB_SEEKER", "EMPLOYER", "PROCUREMENT_OFFICER", "SUPPLIER"
    );

    private final UserRepository userRepo;
    private final RoleRepository roleRepo;
    private final UserProfileRepository profileRepo;
    private final EmployerRepository employerRepo;
    private final JobSeekerRepository seekerRepo;
    private final AgencyRepository agencyRepo;
    private final InstitutionRepository instRepo;
    private final SupplierRepository supplierRepo;
    private final ContractorRepository contractorRepo;
    private final AuthSessionRepository sessionRepo;
    private final PasswordResetTokenRepository resetRepo;
    private final EmailVerificationTokenRepository verifyRepo;
    private final PasswordEncoder encoder;
    private final CryptoService crypto;
    private final PlatformService platform;
    private final CloudStorageService cloudStorage;
    private final com.addisbridge.service.SecurityHubService hub;
    private final boolean exposeLocalTokens;

    public AuthController(UserRepository userRepo, RoleRepository roleRepo, UserProfileRepository profileRepo,
                          EmployerRepository employerRepo, JobSeekerRepository seekerRepo, AgencyRepository agencyRepo,
                          InstitutionRepository instRepo, SupplierRepository supplierRepo, ContractorRepository contractorRepo,
                          AuthSessionRepository sessionRepo, PasswordResetTokenRepository resetRepo,
                          EmailVerificationTokenRepository verifyRepo, PasswordEncoder encoder, CryptoService crypto,
                          PlatformService platform, CloudStorageService cloudStorage,
                          com.addisbridge.service.SecurityHubService hub,
                          @Value("${app.expose-local-tokens:true}") boolean exposeLocalTokens) {
        this.userRepo = userRepo; this.roleRepo = roleRepo; this.profileRepo = profileRepo;
        this.employerRepo = employerRepo; this.seekerRepo = seekerRepo; this.agencyRepo = agencyRepo;
        this.instRepo = instRepo; this.supplierRepo = supplierRepo; this.contractorRepo = contractorRepo;
        this.sessionRepo = sessionRepo; this.resetRepo = resetRepo; this.verifyRepo = verifyRepo;
        this.encoder = encoder; this.crypto = crypto; this.platform = platform;
        this.cloudStorage = cloudStorage; this.hub = hub; this.exposeLocalTokens = exposeLocalTokens;
    }

    @PostMapping("/register")
    public Map<String, Object> register(@RequestBody Map<String, String> body, HttpServletRequest req) {
        String email = str(body, "email").toLowerCase();
        String password = str(body, "password");
        String fullName = str(body, "fullName");
        String roleName = str(body, "role").toUpperCase();
        if (email.isBlank() || password.length() < 6 || fullName.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Full name, valid email, and password (min 6 chars) are required.");
        }
        if (!SELF_ROLES.contains(roleName)) roleName = "JOB_SEEKER";
        if (userRepo.existsByEmailIgnoreCase(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "An account with this email already exists.");
        }

        User u = new User();
        u.setEmail(email); u.setPasswordHash(encoder.encode(password));
        u.setRole(roleRepo.findByName(roleName).orElseThrow());
        u.setEmailVerified(false); u.setAccountStatus("ACTIVE");
        u = userRepo.save(u);

        UserProfile p = new UserProfile();
        p.setUser(u); p.setFullName(fullName); p.setPhone(str(body, "phone"));
        p.setRegion(body.getOrDefault("region", "Addis Ababa"));
        p.setAvatarInitials(initials(fullName));
        profileRepo.save(p);

        String orgName = str(body, "organizationName");
        String tin = str(body, "tinNumber");
        String lic = str(body, "licenseNo");
        switch (roleName) {
            case "JOB_SEEKER" -> { JobSeeker js = new JobSeeker(); js.setUser(u); js.setSkills(str(body, "skills")); seekerRepo.save(js); }
            case "EMPLOYER" -> { Employer e = new Employer(); e.setUser(u); e.setCompanyName(orgName.isBlank() ? fullName : orgName); e.setTinNumber(tin); e.setLicenseNo(lic); employerRepo.save(e); }
            case "PROCUREMENT_OFFICER" -> { Institution i = new Institution(); i.setUser(u); i.setInstitutionName(orgName.isBlank() ? fullName : orgName); instRepo.save(i); }
            case "SUPPLIER" -> { Supplier s = new Supplier(); s.setUser(u); s.setCompanyName(orgName.isBlank() ? fullName : orgName); s.setTinNumber(tin); s.setLicenseNo(lic); supplierRepo.save(s); }
        }

        // Issue email verification token
        String verifyCode = crypto.randomDigits(6);
        EmailVerificationToken evt = new EmailVerificationToken();
        evt.setUser(u); evt.setTokenHash(crypto.sha256(verifyCode)); evt.setExpiresAt(LocalDateTime.now().plusHours(24));
        verifyRepo.save(evt);

        platform.audit(email, roleName, "USER_REGISTERED", "USER", u.getId(), "New registration");
        Map<String, Object> resp = new LinkedHashMap<>(issueSession(u, req));
        if (exposeLocalTokens) resp.put("localVerificationCode", verifyCode);
        return resp;
    }

    @PostMapping("/login")
    public Map<String, Object> login(@RequestBody Map<String, String> body, HttpServletRequest req) {
        String rawId = str(body, "username");
        final String identifier = (rawId.isBlank() ? str(body, "email") : rawId).toLowerCase();
        String password = str(body, "password");
        String ip = hub.clientIp(req);
        String ua = Objects.toString(req.getHeader("User-Agent"), "Web Browser");
        SecurityPolicy policy = hub.getPolicy();

        User u = userRepo.findByEmailIgnoreCase(identifier)
                .or(() -> userRepo.findByUsernameIgnoreCase(identifier))
                .orElse(null);

        if (u != null && u.getLockedUntil() != null) {
            if (u.getLockedUntil().isAfter(LocalDateTime.now())) {
                hub.logLogin(u.getId(), identifier, ip, ua, "LOCKED", true, "Account locked");
                throw new ApiException(HttpStatus.LOCKED, "Account temporarily locked. Try again later or ask Admin to unlock.");
            }
            u.setLockedUntil(null); u.setFailedAttempts(0); userRepo.save(u);
        }

        if (u == null || !encoder.matches(password, u.getPasswordHash())) {
            if (u != null) {
                int fails = u.getFailedAttempts() + 1;
                u.setFailedAttempts(fails);
                if (fails >= policy.getMaxLoginAttempts()) {
                    u.setLockedUntil(LocalDateTime.now().plusMinutes(policy.getLockoutMinutes()));
                    userRepo.save(u);
                    hub.logLogin(u.getId(), identifier, ip, ua, "LOCKED", true, "Auto-locked after " + fails + " fails");
                    hub.reportIncident("Account locked: " + u.getEmail(), "HIGH", u.getEmail(), ip, "Repeated failed logins", "SYSTEM");
                    platform.notifyUser(u.getId(), "Account Locked", "Your account was locked for " + policy.getLockoutMinutes() + " min due to failed sign-in attempts.");
                    throw new ApiException(HttpStatus.LOCKED, "Account locked for " + policy.getLockoutMinutes() + " minutes.");
                }
                userRepo.save(u);
                hub.logLogin(u.getId(), identifier, ip, ua, "FAILED", fails >= 3, "Wrong password #" + fails);
            } else {
                hub.logLogin(null, identifier, ip, ua, "FAILED", false, "Unknown user");
            }
            platform.audit(identifier, "PUBLIC", "LOGIN_FAILED", "USER", "", "Invalid credentials");
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid username/email or password.");
        }
        if (!"ACTIVE".equals(u.getAccountStatus())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Your account is currently suspended.");
        }
        u.setFailedAttempts(0); u.setLockedUntil(null);
        if (u.isTwoFactorEnabled() && u.getTwoFactorSecretEnc() != null) {
            userRepo.save(u);
            hub.logLogin(u.getId(), identifier, ip, ua, "2FA_REQUIRED", false, "Waiting for 2FA code");
            return Map.of("mfaRequired", true, "mfaToken", crypto.issueMfaToken(u.getId(), u.getEmail()), "message", "Enter your 6-digit 2FA code.");
        }
        u.setLastLoginAt(LocalDateTime.now());
        userRepo.save(u);
        hub.logLogin(u.getId(), u.getEmail(), ip, ua, "SUCCESS", false, "Signed in");
        platform.audit(u.getEmail(), u.getRole().getName(), "LOGIN", "USER", u.getId(), "Signed in");
        return issueSession(u, req);
    }

    @PostMapping("/2fa/verify-login")
    public Map<String, Object> verify2faLogin(@RequestBody Map<String, String> body, HttpServletRequest req) {
        Long uid = crypto.verifyMfaToken(str(body, "mfaToken"));
        if (uid == null) throw new ApiException(HttpStatus.UNAUTHORIZED, "2FA session expired. Sign in again.");
        User u = userRepo.findById(uid).orElseThrow();
        String secret = crypto.decryptText("totp|" + u.getId(), u.getTwoFactorSecretEnc());
        if (!crypto.verifyTotpCode(secret, str(body, "code"))) {
            hub.logLogin(u.getId(), u.getEmail(), hub.clientIp(req), Objects.toString(req.getHeader("User-Agent"), ""), "2FA_FAILED", true, "Invalid 2FA code");
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid 6-digit 2FA code.");
        }
        u.setLastLoginAt(LocalDateTime.now()); userRepo.save(u);
        hub.logLogin(u.getId(), u.getEmail(), hub.clientIp(req), Objects.toString(req.getHeader("User-Agent"), ""), "SUCCESS", false, "Signed in with 2FA");
        return issueSession(u, req);
    }

    @PostMapping("/logout")
    public Map<String, Object> logout(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        sessionRepo.findById(au.jti()).ifPresent(s -> { s.setRevoked(true); sessionRepo.save(s); });
        platform.audit(au.email(), au.role(), "LOGOUT", "USER", au.id(), "Signed out");
        return Map.of("ok", true);
    }

    @GetMapping("/me")
    public Map<String, Object> me(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        return userDto(userRepo.findById(au.id()).orElseThrow());
    }

    @PutMapping("/profile")
    public Map<String, Object> updateProfile(Authentication auth, @RequestBody Map<String, String> body, HttpServletRequest req) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        User u = userRepo.findById(au.id()).orElseThrow();
        String oldEmail = u.getEmail();
        boolean emailChanged = false;
        if (body.containsKey("email")) {
            String nextEmail = str(body, "email").toLowerCase();
            if (nextEmail.isBlank() || !nextEmail.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Please enter a valid email address.");
            }
            if (!nextEmail.equalsIgnoreCase(oldEmail)) {
                if (userRepo.existsByEmailIgnoreCase(nextEmail)) {
                    throw new ApiException(HttpStatus.CONFLICT, "An account with this email already exists.");
                }
                u.setEmail(nextEmail);
                userRepo.save(u);
                emailChanged = true;
            }
        }
        UserProfile p = profileRepo.findByUserId(u.getId()).orElseGet(() -> { UserProfile np = new UserProfile(); np.setUser(u); return np; });
        if (!str(body, "fullName").isBlank()) { p.setFullName(str(body, "fullName")); p.setAvatarInitials(initials(p.getFullName())); }
        p.setPhone(body.getOrDefault("phone", p.getPhone()));
        p.setRegion(body.getOrDefault("region", p.getRegion()));
        p.setCity(body.getOrDefault("city", p.getCity()));
        p.setAddress(body.getOrDefault("address", p.getAddress()));
        p.setBio(body.getOrDefault("bio", p.getBio()));
        profileRepo.save(p);
        seekerRepo.findByUserId(u.getId()).ifPresent(js -> {
            if (body.containsKey("skills")) js.setSkills(body.get("skills"));
            if (body.containsKey("education")) js.setEducation(body.get("education"));
            if (body.containsKey("headline")) js.setHeadline(body.get("headline"));
            seekerRepo.save(js);
        });
        Map<String, Object> result = new LinkedHashMap<>(userDto(u));
        if (emailChanged) {
            sessionRepo.findById(au.jti()).ifPresent(s -> { s.setRevoked(true); sessionRepo.save(s); });
            Map<String, Object> fresh = issueSession(u, req);
            result.put("newToken", fresh.get("token"));
            platform.audit(u.getEmail(), u.getRole().getName(), "EMAIL_CHANGED", "USER", u.getId(), oldEmail + " -> " + u.getEmail());
        } else {
            platform.audit(u.getEmail(), u.getRole().getName(), "PROFILE_UPDATED", "USER", u.getId(), "Profile edited");
        }
        return result;
    }

    @PostMapping(value = "/profile/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, Object> uploadPhoto(Authentication auth, @RequestParam("photo") MultipartFile photo) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        if (photo == null || photo.isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST, "Please choose an image file.");
        if (photo.getSize() > 5L * 1024 * 1024) throw new ApiException(HttpStatus.BAD_REQUEST, "Profile photo must be 5 MB or smaller.");
        String ct = Objects.requireNonNullElse(photo.getContentType(), "").toLowerCase();
        if (!ct.startsWith("image/")) throw new ApiException(HttpStatus.BAD_REQUEST, "Only JPG, PNG, or WebP images are allowed.");
        String origName = Objects.requireNonNullElse(photo.getOriginalFilename(), "photo.png").toLowerCase();
        if (!origName.endsWith(".png") && !origName.endsWith(".jpg") && !origName.endsWith(".jpeg") && !origName.endsWith(".webp")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Only JPG, PNG, or WebP images are allowed.");
        }

        User u = userRepo.findById(au.id()).orElseThrow();
        UserProfile p = profileRepo.findByUserId(u.getId()).orElseGet(() -> { UserProfile np = new UserProfile(); np.setUser(u); np.setFullName(u.getEmail()); return np; });
        String oldLocal = p.getPhotoStoredName();
        Long oldTgId = p.getPhotoStorageFileId();
        StoredFile stored = cloudStorage.uploadFile(
                photo, StorageCategory.IMAGES, "PUBLIC", null,
                "Profile photo for " + u.getEmail(), "avatar,profile",
                "PROFILE", String.valueOf(u.getId()), au);
        p.setPhotoStorageFileId(stored.getId());
        p.setPhotoStoredName(null);
        profileRepo.save(p);
        platform.deleteFileQuietly(oldLocal);
        cloudStorage.deleteFileQuietly(oldTgId, au);
        platform.audit(u.getEmail(), u.getRole().getName(), "PROFILE_PHOTO_UPDATED", "USER", u.getId(), stored.getOriginalName());
        return userDto(u);
    }

    @DeleteMapping("/profile/photo")
    public Map<String, Object> removePhoto(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        User u = userRepo.findById(au.id()).orElseThrow();
        profileRepo.findByUserId(u.getId()).ifPresent(p -> {
            String oldLocal = p.getPhotoStoredName();
            Long oldTgId = p.getPhotoStorageFileId();
            p.setPhotoStoredName(null);
            p.setPhotoStorageFileId(null);
            profileRepo.save(p);
            platform.deleteFileQuietly(oldLocal);
            cloudStorage.deleteFileQuietly(oldTgId, au);
        });
        platform.audit(u.getEmail(), u.getRole().getName(), "PROFILE_PHOTO_REMOVED", "USER", u.getId(), "Removed avatar");
        return userDto(u);
    }

    @PutMapping("/change-password")
    public Map<String, Object> changePassword(Authentication auth, @RequestBody Map<String, String> body) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        User u = userRepo.findById(au.id()).orElseThrow();
        String cur = str(body, "currentPassword");
        String next = str(body, "newPassword");
        if (next.length() < 6) throw new ApiException(HttpStatus.BAD_REQUEST, "New password must be at least 6 characters.");
        if (!encoder.matches(cur, u.getPasswordHash())) throw new ApiException(HttpStatus.BAD_REQUEST, "Current password is incorrect.");
        u.setPasswordHash(encoder.encode(next));
        userRepo.save(u);
        int revoked = 0;
        for (AuthSession s : sessionRepo.findByUserId(u.getId())) {
            if (!s.getTokenJti().equals(au.jti()) && !s.isRevoked()) { s.setRevoked(true); sessionRepo.save(s); revoked++; }
        }
        platform.audit(u.getEmail(), u.getRole().getName(), "PASSWORD_CHANGED", "USER", u.getId(), "Password changed; " + revoked + " sessions revoked");
        platform.notifyUser(u.getId(), "Password Updated", "Your password was changed and other active sessions were signed out.");
        return Map.of("ok", true, "revokedSessions", revoked);
    }

    @PostMapping("/forgot-password")
    public Map<String, Object> forgotPassword(@RequestBody Map<String, String> body) {
        String email = str(body, "email").toLowerCase();
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("ok", true);
        res.put("message", "If that email is registered, a 6-digit password reset code has been generated.");
        userRepo.findByEmailIgnoreCase(email).ifPresent(u -> {
            String code = crypto.randomDigits(6);
            PasswordResetToken prt = new PasswordResetToken();
            prt.setUser(u); prt.setCodeHash(crypto.sha256(code)); prt.setExpiresAt(LocalDateTime.now().plusMinutes(15));
            resetRepo.save(prt);
            platform.audit(email, "PUBLIC", "PASSWORD_RESET_REQUESTED", "USER", u.getId(), "One-time code issued");
            if (exposeLocalTokens) res.put("localResetCode", code);
        });
        return res;
    }

    @PostMapping("/reset-password")
    public Map<String, Object> resetPassword(@RequestBody Map<String, String> body) {
        String email = str(body, "email").toLowerCase();
        String code = str(body, "code");
        String newPw = str(body, "newPassword");
        if (newPw.length() < 6) throw new ApiException(HttpStatus.BAD_REQUEST, "Password must be at least 6 characters.");
        User u = userRepo.findByEmailIgnoreCase(email).orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Invalid email or reset code."));
        PasswordResetToken prt = resetRepo.findTopByUserIdAndCodeHashAndUsedFalseOrderByIdDesc(u.getId(), crypto.sha256(code))
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Invalid reset code."));
        if (prt.getExpiresAt().isBefore(LocalDateTime.now())) throw new ApiException(HttpStatus.BAD_REQUEST, "Reset code has expired.");
        u.setPasswordHash(encoder.encode(newPw)); userRepo.save(u);
        prt.setUsed(true); resetRepo.save(prt);
        sessionRepo.findByUserId(u.getId()).forEach(s -> { s.setRevoked(true); sessionRepo.save(s); });
        platform.audit(email, u.getRole().getName(), "PASSWORD_RESET", "USER", u.getId(), "Completed via one-time code");
        return Map.of("ok", true);
    }

    @PostMapping("/verify-email")
    public Map<String, Object> verifyEmail(@RequestBody Map<String, String> body) {
        String email = str(body, "email").toLowerCase();
        String code = str(body, "code");
        User u = userRepo.findByEmailIgnoreCase(email).orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "User not found."));
        EmailVerificationToken evt = verifyRepo.findTopByUserIdAndTokenHashAndUsedFalseOrderByIdDesc(u.getId(), crypto.sha256(code))
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Invalid verification code."));
        evt.setUsed(true); verifyRepo.save(evt);
        u.setEmailVerified(true); userRepo.save(u);
        return Map.of("verified", true);
    }

    @GetMapping("/sessions")
    public List<Map<String, Object>> sessions(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        return sessionRepo.findByUserIdAndRevokedFalseOrderByCreatedAtDesc(au.id()).stream().map(s -> Map.<String, Object>of(
                "deviceInfo", Objects.toString(s.getDeviceInfo(), "Web Browser"),
                "createdAt", s.getCreatedAt().toString(),
                "current", s.getTokenJti().equals(au.jti())
        )).toList();
    }

    @PostMapping("/sessions/revoke-others")
    public Map<String, Object> revokeOthers(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        int n = 0;
        for (AuthSession s : sessionRepo.findByUserId(au.id())) {
            if (!s.getTokenJti().equals(au.jti()) && !s.isRevoked()) { s.setRevoked(true); sessionRepo.save(s); n++; }
        }
        return Map.of("revoked", n);
    }

    private Map<String, Object> issueSession(User u, HttpServletRequest req) {
        int ttl = Math.max(1, hub.getPolicy().getSessionTimeoutHours());
        CryptoService.JwtClaims claims = crypto.issueJwt(u.getId(), u.getEmail(), u.getRole().getName(), ttl);
        AuthSession s = new AuthSession();
        s.setTokenJti(claims.jti()); s.setUser(u);
        String ua = Objects.toString(req.getHeader("User-Agent"), "Web Browser");
        s.setDeviceInfo(hub.shortDevice(ua));
        s.setIpAddress(hub.clientIp(req));
        s.setLastSeenAt(LocalDateTime.now());
        s.setExpiresAt(LocalDateTime.now().plusHours(ttl));
        sessionRepo.save(s);
        return Map.of("token", crypto.signJwt(claims), "user", userDto(u));
    }

    private Map<String, Object> userDto(User u) {
        UserProfile p = profileRepo.findByUserId(u.getId()).orElse(null);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", u.getId()); m.put("email", u.getEmail()); m.put("username", Objects.toString(u.getUsername(), ""));
        m.put("role", u.getRole().getName()); m.put("roleDisplay", u.getRole().getDisplayName());
        m.put("emailVerified", u.isEmailVerified()); m.put("accountStatus", u.getAccountStatus());
        m.put("fullName", p != null ? p.getFullName() : u.getEmail());
        m.put("phone", p != null ? Objects.toString(p.getPhone(), "") : "");
        m.put("region", p != null ? Objects.toString(p.getRegion(), "Addis Ababa") : "Addis Ababa");
        m.put("city", p != null ? Objects.toString(p.getCity(), "") : "");
        m.put("bio", p != null ? Objects.toString(p.getBio(), "") : "");
        m.put("initials", p != null ? Objects.toString(p.getAvatarInitials(), "AB") : "AB");
        boolean hasPhoto = p != null && (p.getPhotoStorageFileId() != null || (p.getPhotoStoredName() != null && !p.getPhotoStoredName().isBlank()));
        String photoVer = p == null ? "" : (p.getPhotoStorageFileId() != null ? "tg-" + p.getPhotoStorageFileId() : Objects.toString(p.getPhotoStoredName(), ""));
        m.put("photoUrl", hasPhoto ? "/api/users/" + u.getId() + "/photo?v=" + photoVer : "");
        employerRepo.findByUserId(u.getId()).ifPresent(e -> { m.put("organizationName", e.getCompanyName()); m.put("verificationStatus", e.getVerificationStatus()); });
        agencyRepo.findByUserId(u.getId()).ifPresent(a -> { m.put("organizationName", a.getAgencyName()); m.put("verificationStatus", a.getVerificationStatus()); });
        instRepo.findByUserId(u.getId()).ifPresent(i -> { m.put("organizationName", i.getInstitutionName()); m.put("verificationStatus", i.getVerificationStatus()); });
        supplierRepo.findByUserId(u.getId()).ifPresent(s -> { m.put("organizationName", s.getCompanyName()); m.put("verificationStatus", s.getVerificationStatus()); });
        contractorRepo.findByUserId(u.getId()).ifPresent(c -> { m.put("organizationName", c.getCompanyName()); m.put("verificationStatus", c.getVerificationStatus()); });
        seekerRepo.findByUserId(u.getId()).ifPresent(js -> {
            m.put("skills", Objects.toString(js.getSkills(), ""));
            m.put("headline", Objects.toString(js.getHeadline(), ""));
            m.put("education", Objects.toString(js.getEducation(), ""));
        });
        return m;
    }

    private String str(Map<String, String> m, String k) { return m.getOrDefault(k, "").trim(); }
    private String initials(String n) {
        String[] p = n.trim().split("\\s+");
        return (p[0].substring(0, 1) + (p.length > 1 ? p[p.length - 1].substring(0, 1) : "")).toUpperCase();
    }
}
