package com.addisbridge.service;

import com.addisbridge.entity.*;
import com.addisbridge.exception.GlobalExceptionHandler.ApiException;
import com.addisbridge.repository.*;
import com.addisbridge.security.CryptoService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

@Service
public class PlatformService {
    private static final String GENESIS = "0".repeat(64);
    private static final Set<String> ALLOWED_EXT = Set.of(".pdf", ".doc", ".docx", ".xls", ".xlsx", ".png", ".jpg", ".jpeg", ".webp", ".zip");
    private static final Set<String> ALLOWED_IMG_EXT = Set.of(".png", ".jpg", ".jpeg", ".webp");
    private static final long MAX_PHOTO_BYTES = 5L * 1024 * 1024;

    private final AuditLogRepository auditRepo;
    private final NotificationRepository notifRepo;
    private final UserRepository userRepo;
    private final CryptoService crypto;
    private final Path uploadRoot;

    public PlatformService(AuditLogRepository auditRepo, NotificationRepository notifRepo, UserRepository userRepo,
                           CryptoService crypto, @Value("${app.upload-dir}") String uploadDir) {
        this.auditRepo = auditRepo; this.notifRepo = notifRepo; this.userRepo = userRepo; this.crypto = crypto;
        this.uploadRoot = Path.of(uploadDir).toAbsolutePath().normalize();
        try { Files.createDirectories(this.uploadRoot); } catch (Exception e) { throw new IllegalStateException(e); }
    }

    public synchronized void audit(String email, String role, String action, String entityType, Object entityId, String details) {
        String prev = auditRepo.findTopByOrderByIdDesc().map(AuditLog::getEntryHash).orElse(GENESIS);
        String idStr = entityId == null ? "" : String.valueOf(entityId);
        String hash = crypto.sha256(prev + "|" + email + "|" + role + "|" + action + "|" + entityType + "|" + idStr + "|" + (details == null ? "" : details));
        AuditLog log = new AuditLog();
        log.setActorEmail(email); log.setActorRole(role); log.setAction(action);
        log.setEntityType(entityType); log.setEntityId(idStr); log.setDetails(details);
        log.setPrevHash(prev); log.setEntryHash(hash);
        auditRepo.save(log);
    }

    public Map<String, Object> verifyAuditChain() {
        List<AuditLog> all = auditRepo.findAllByOrderByIdAsc();
        String expectedPrev = GENESIS;
        Long brokenId = null;
        for (AuditLog a : all) {
            String computed = crypto.sha256(a.getPrevHash() + "|" + a.getActorEmail() + "|" + a.getActorRole() + "|" +
                    a.getAction() + "|" + a.getEntityType() + "|" + a.getEntityId() + "|" + (a.getDetails() == null ? "" : a.getDetails()));
            if (!expectedPrev.equals(a.getPrevHash()) || !computed.equals(a.getEntryHash())) {
                brokenId = a.getId(); break;
            }
            expectedPrev = a.getEntryHash();
        }
        return Map.of("valid", brokenId == null, "totalEntries", all.size(), "brokenAtId", brokenId == null ? 0 : brokenId, "latestHash", expectedPrev);
    }

    public void notifyUser(Long userId, String title, String message) {
        userRepo.findById(userId).ifPresent(u -> {
            Notification n = new Notification();
            n.setUser(u); n.setTitle(title); n.setMessage(message);
            notifRepo.save(n);
        });
    }

    public record SavedFile(String originalName, String storedName, long size) {}

    public String validateFile(MultipartFile file) {
        if (file == null || file.isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST, "Uploaded file is empty.");
        String orig = Path.of(Objects.requireNonNullElse(file.getOriginalFilename(), "file.pdf")).getFileName().toString()
                .replaceAll("[^a-zA-Z0-9._ -]", "_");
        int dot = orig.lastIndexOf('.');
        String ext = dot >= 0 ? orig.substring(dot).toLowerCase() : "";
        if (!ALLOWED_EXT.contains(ext)) throw new ApiException(HttpStatus.BAD_REQUEST, "Unsupported file type: " + ext);
        return orig;
    }

    public SavedFile storeFile(MultipartFile file) {
        String orig = validateFile(file);
        int dot = orig.lastIndexOf('.');
        String ext = dot >= 0 ? orig.substring(dot).toLowerCase() : "";
        try {
            String stored = UUID.randomUUID() + ext;
            Path target = uploadRoot.resolve(stored).normalize();
            if (!target.startsWith(uploadRoot)) throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid file path.");
            byte[] bytes = file.getBytes();
            Files.write(target, bytes);
            return new SavedFile(orig, stored, bytes.length);
        } catch (ApiException e) { throw e; }
        catch (Exception e) { throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not store uploaded file."); }
    }

    public SavedFile storeImage(MultipartFile file) {
        if (file == null || file.isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST, "Please choose an image file.");
        if (file.getSize() > MAX_PHOTO_BYTES) throw new ApiException(HttpStatus.BAD_REQUEST, "Profile photo must be 5 MB or smaller.");
        String ct = Objects.requireNonNullElse(file.getContentType(), "").toLowerCase();
        if (!ct.startsWith("image/")) throw new ApiException(HttpStatus.BAD_REQUEST, "Only JPG, PNG, or WebP images are allowed.");
        String orig = Path.of(Objects.requireNonNullElse(file.getOriginalFilename(), "photo.png")).getFileName().toString()
                .replaceAll("[^a-zA-Z0-9._ -]", "_");
        int dot = orig.lastIndexOf('.');
        String ext = dot >= 0 ? orig.substring(dot).toLowerCase() : "";
        if (!ALLOWED_IMG_EXT.contains(ext)) throw new ApiException(HttpStatus.BAD_REQUEST, "Only JPG, PNG, or WebP images are allowed.");
        try {
            String stored = "avatar-" + UUID.randomUUID() + ext;
            Path target = uploadRoot.resolve(stored).normalize();
            if (!target.startsWith(uploadRoot)) throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid file path.");
            byte[] bytes = file.getBytes();
            Files.write(target, bytes);
            return new SavedFile(orig, stored, bytes.length);
        } catch (ApiException e) { throw e; }
        catch (Exception e) { throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not save profile photo."); }
    }

    public void deleteFileQuietly(String storedName) {
        if (storedName == null || storedName.isBlank()) return;
        try {
            Path p = uploadRoot.resolve(storedName).normalize();
            if (p.startsWith(uploadRoot)) Files.deleteIfExists(p);
        } catch (Exception ignored) {}
    }

    public Path resolveFile(String storedName) {
        Path p = uploadRoot.resolve(storedName).normalize();
        if (!p.startsWith(uploadRoot) || !Files.exists(p)) throw new ApiException(HttpStatus.NOT_FOUND, "File not found.");
        return p;
    }
}
