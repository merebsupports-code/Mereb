package com.addisbridge.service;

import com.addisbridge.entity.*;
import com.addisbridge.exception.GlobalExceptionHandler.ApiException;
import com.addisbridge.repository.StorageActivityLogRepository;
import com.addisbridge.repository.StoredFileRepository;
import com.addisbridge.repository.UserRepository;
import com.addisbridge.security.AuthUser;
import com.addisbridge.security.CryptoService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.*;

@Service
public class CloudStorageService {
    private static final Set<String> VALID_VISIBILITIES = Set.of("PRIVATE", "SHARED", "PUBLIC");
    private static final Set<String> VALID_ROLES = Set.of(
            "SUPER_ADMIN", "JOB_SEEKER", "EMPLOYER", "PROCUREMENT_OFFICER", "EVALUATION_COMMITTEE", "SUPPLIER"
    );

    private static final Set<String> DOC_EXT = Set.of(
            ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx",
            ".txt", ".csv", ".rtf", ".odt", ".ods", ".md", ".json", ".xml"
    );
    private static final Set<String> IMG_EXT = Set.of(".png", ".jpg", ".jpeg", ".webp", ".gif");
    private static final Set<String> VID_EXT = Set.of(".mp4", ".mov", ".webm", ".mkv", ".avi");
    private static final Set<String> BACKUP_EXT = Set.of(".zip", ".tar", ".gz", ".7z", ".sql", ".bak", ".json", ".csv", ".xml");
    private static final Set<String> CV_EXT = Set.of(".pdf", ".doc", ".docx", ".txt", ".rtf", ".odt");
    private static final Set<String> TENDER_EXT = Set.of(
            ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".zip", ".txt", ".csv"
    );
    private static final Set<String> ALL_SAFE_EXT = buildAllSafeExt();

    private static Set<String> buildAllSafeExt() {
        Set<String> all = new HashSet<>();
        all.addAll(DOC_EXT);
        all.addAll(IMG_EXT);
        all.addAll(VID_EXT);
        all.addAll(BACKUP_EXT);
        all.addAll(CV_EXT);
        all.addAll(TENDER_EXT);
        return Collections.unmodifiableSet(all);
    }

    private final TelegramStorageService telegram;
    private final MerebCloudClient merebCloud;
    private final StoredFileRepository fileRepo;
    private final StorageActivityLogRepository activityRepo;
    private final UserRepository userRepo;
    private final CryptoService crypto;
    private final PlatformService platform;

    public record DownloadedFile(StoredFile metadata, byte[] bytes) {}

    public CloudStorageService(TelegramStorageService telegram,
                               MerebCloudClient merebCloud,
                               StoredFileRepository fileRepo,
                               StorageActivityLogRepository activityRepo,
                               UserRepository userRepo,
                               CryptoService crypto,
                               PlatformService platform) {
        this.telegram = telegram;
        this.merebCloud = merebCloud;
        this.fileRepo = fileRepo;
        this.activityRepo = activityRepo;
        this.userRepo = userRepo;
        this.crypto = crypto;
        this.platform = platform;
    }

    public Map<String, Object> getCloudStatus() {
        return merebCloud.checkStatus();
    }

    public Map<String, Object> getConfig() {
        Map<StorageCategory, Boolean> status = telegram.channelStatusMap();
        List<Map<String, Object>> categories = Arrays.stream(StorageCategory.values())
                .map(c -> Map.<String, Object>of(
                        "key", c.name(),
                        "label", c.getDisplayName(),
                        "channelName", c.getChannelName(),
                        "icon", c.getIcon(),
                        "configured", Boolean.TRUE.equals(status.get(c)),
                        "allowedExtensions", allowedExtensionsFor(c).stream().sorted().toList()
                )).toList();

        return Map.of(
                "provider", "TELEGRAM_BOT_API",
                "botConfigured", telegram.isBotConfigured(),
                "cloudHub", merebCloud.checkStatus(),
                "maxUploadBytes", TelegramStorageService.MAX_UPLOAD_BYTES,
                "maxUploadMb", 50,
                "maxBotDownloadBytes", TelegramStorageService.MAX_BOT_DOWNLOAD_BYTES,
                "maxBotDownloadMb", 20,
                "visibilities", List.of("PRIVATE", "SHARED", "PUBLIC"),
                "roles", VALID_ROLES.stream().sorted().toList(),
                "categories", categories
        );
    }

    public StoredFile uploadFile(MultipartFile file,
                                 StorageCategory category,
                                 String visibility,
                                 String allowedRoles,
                                 String description,
                                 String tags,
                                 String entityType,
                                 String entityId,
                                 AuthUser actor) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Uploaded file is empty.");
        }
        if (file.getSize() > TelegramStorageService.MAX_UPLOAD_BYTES) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE,
                    "File exceeds the 50 MB Standard Telegram Bot API upload limit.");
        }

        String safeName = sanitizeFilename(file.getOriginalFilename());
        String ext = extensionOf(safeName);
        validateExtension(ext, category);

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Could not read uploaded file.");
        }
        if (bytes.length == 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Uploaded file is empty.");
        }
        if (bytes.length > TelegramStorageService.MAX_UPLOAD_BYTES) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE,
                    "File exceeds the 50 MB Standard Telegram Bot API upload limit.");
        }

        String normVis = normalizeVisibility(visibility);
        String normRoles = "SHARED".equals(normVis) ? normalizeRoles(allowedRoles) : "";
        String contentType = safeContentType(file.getContentType(), ext);
        String caption = category.getChannelName() + " | " + safeName + " | by " + actor.email();

        User owner = userRepo.findById(actor.id()).orElseThrow();
        StoredFile sf = new StoredFile();
        sf.setOriginalName(safeName);
        sf.setContentType(contentType);
        sf.setFileSize(bytes.length);
        sf.setCategory(category);
        sf.setVisibility(normVis);
        sf.setAllowedRoles(normRoles.isEmpty() ? null : normRoles);
        sf.setDescription(trimMax(description, 1000));
        sf.setTags(trimMax(tags, 255));

        MerebCloudClient.CloudUploadResult viaCloud = merebCloud.isConfigured()
                ? merebCloud.upload(bytes, safeName, contentType, category.name(), trimMax(description, 1000), trimMax(tags, 255), normVis)
                : null;
        if (viaCloud != null) {
            sf.setCloudFileId(viaCloud.cloudFileId());
            sf.setTelegramChannelId("MEREB_CLOUD");
            sf.setTelegramMessageId(viaCloud.cloudFileId());
            sf.setTelegramFileId("mc:" + viaCloud.cloudFileId());
            sf.setTelegramFileUniqueId("mc_" + viaCloud.cloudFileId());
            sf.setTelegramMethod("cloud_hub");
        } else {
            TelegramStorageService.TelegramUploadResult tg =
                    telegram.uploadDocument(bytes, safeName, contentType, category, caption);
            sf.setTelegramChannelId(tg.channelId());
            sf.setTelegramMessageId(tg.messageId());
            sf.setTelegramFileId(tg.fileId());
            sf.setTelegramFileUniqueId(tg.fileUniqueId());
            sf.setTelegramMethod(tg.method());
        }
        sf.setDownloadAllowedViaBot(bytes.length <= TelegramStorageService.MAX_BOT_DOWNLOAD_BYTES);
        sf.setSha256Hash(crypto.sha256Hex(bytes));
        sf.setOwner(owner);
        sf.setEntityType((entityType == null || entityType.isBlank()) ? "GENERAL" : entityType.trim().toUpperCase());
        sf.setEntityId((entityId == null || entityId.isBlank()) ? null : entityId.trim());
        sf = fileRepo.save(sf);

        String details = "Uploaded to " + category.getChannelName() + " (" + formatBytes(bytes.length)
                + ", visibility=" + normVis
                + (sf.isDownloadAllowedViaBot() ? "" : ", >20MB Bot download restricted") + ")";
        logActivity(sf, "UPLOAD", actor, details);
        platform.audit(actor.email(), actor.role(), "STORAGE_FILE_UPLOADED", "STORED_FILE", sf.getId(),
                category.name() + " | " + safeName + " | " + bytes.length + "B");
        return sf;
    }

    public List<StoredFile> listAccessibleFiles(AuthUser actor, String q, String categoryRaw,
                                                String visibilityRaw, Boolean mine) {
        StorageCategory catFilter = StorageCategory.fromString(categoryRaw).orElse(null);
        String visFilter = (visibilityRaw == null || visibilityRaw.isBlank()) ? null : visibilityRaw.trim().toUpperCase();
        String query = (q == null || q.isBlank()) ? null : q.trim().toLowerCase();

        List<StoredFile> source;
        if (Boolean.TRUE.equals(mine)) {
            source = fileRepo.findByOwnerIdOrderByUploadedAtDesc(actor.id());
        } else if (catFilter != null) {
            source = fileRepo.findByCategoryOrderByUploadedAtDesc(catFilter);
        } else {
            source = fileRepo.findAllByOrderByUploadedAtDesc();
        }

        return source.stream()
                .filter(f -> canView(f, actor))
                .filter(f -> catFilter == null || f.getCategory() == catFilter)
                .filter(f -> visFilter == null || visFilter.equalsIgnoreCase(f.getVisibility()))
                .filter(f -> query == null || matchesQuery(f, query))
                .toList();
    }

    public StoredFile getAccessibleFile(Long fileId, AuthUser actor) {
        StoredFile sf = fileRepo.findById(fileId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "File not found."));
        if (!canView(sf, actor)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You do not have permission to access this file.");
        }
        return sf;
    }

    public DownloadedFile downloadFile(Long fileId, AuthUser actor) {
        StoredFile sf = getAccessibleFile(fileId, actor);
        return fetchAndTrack(sf, actor);
    }

    /** Internal helper for authorized domain controllers (e.g., CV download after explicit owner/poster check). */
    public DownloadedFile downloadAuthorizedFile(Long fileId, AuthUser actor) {
        StoredFile sf = fileRepo.findById(fileId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "File not found."));
        return fetchAndTrack(sf, actor);
    }

    /** Public avatar download for files explicitly linked to a user profile with PUBLIC visibility. */
    public DownloadedFile downloadPublicFile(Long fileId) {
        StoredFile sf = fileRepo.findById(fileId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "File not found."));
        if (!"PUBLIC".equalsIgnoreCase(sf.getVisibility())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "File is not publicly accessible.");
        }
        byte[] bytes = sf.getCloudFileId() != null
                ? merebCloud.download(sf.getCloudFileId())
                : telegram.downloadFile(sf.getTelegramFileId(), sf.getFileSize());
        if (bytes == null) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Could not download file from Mereb Cloud.");
        }
        return new DownloadedFile(sf, bytes);
    }

    private DownloadedFile fetchAndTrack(StoredFile sf, AuthUser actor) {
        if (!sf.isDownloadAllowedViaBot() || sf.getFileSize() > TelegramStorageService.MAX_BOT_DOWNLOAD_BYTES) {
            logActivity(sf, "DOWNLOAD_BLOCKED", actor,
                    "Blocked: file size (" + formatBytes(sf.getFileSize()) + ") exceeds 20 MB Standard Bot API limit.");
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "This file (" + formatBytes(sf.getFileSize()) + ") exceeds the 20 MB Standard Telegram Bot API download limit. "
                            + "Retrieve it directly from private Telegram channel " + sf.getCategory().getChannelName() + ".");
        }

        byte[] bytes = sf.getCloudFileId() != null
                ? merebCloud.download(sf.getCloudFileId())
                : telegram.downloadFile(sf.getTelegramFileId(), sf.getFileSize());
        if (bytes == null) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Could not download file from Mereb Cloud.");
        }
        sf.setDownloadCount(sf.getDownloadCount() + 1);
        sf.setLastDownloadedAt(LocalDateTime.now());
        fileRepo.save(sf);
        logActivity(sf, "DOWNLOAD", actor, "Downloaded (" + formatBytes(bytes.length) + ")");
        platform.audit(actor.email(), actor.role(), "STORAGE_FILE_DOWNLOADED", "STORED_FILE", sf.getId(), sf.getOriginalName());
        return new DownloadedFile(sf, bytes);
    }

    public StoredFile updatePermissions(Long fileId, Map<String, Object> body, AuthUser actor) {
        StoredFile sf = fileRepo.findById(fileId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "File not found."));
        if (!canManage(sf, actor)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the file owner or an administrator can modify permissions.");
        }
        if (body.containsKey("visibility")) {
            String vis = normalizeVisibility(String.valueOf(body.get("visibility")));
            sf.setVisibility(vis);
            if (!"SHARED".equals(vis)) {
                sf.setAllowedRoles(null);
            }
        }
        if (body.containsKey("allowedRoles") && "SHARED".equals(sf.getVisibility())) {
            Object raw = body.get("allowedRoles");
            String csv = raw instanceof Collection<?> col
                    ? String.join(",", col.stream().map(String::valueOf).toList())
                    : String.valueOf(raw == null ? "" : raw);
            String norm = normalizeRoles(csv);
            sf.setAllowedRoles(norm.isEmpty() ? null : norm);
        }
        if (body.containsKey("description")) {
            sf.setDescription(trimMax(body.get("description") == null ? null : String.valueOf(body.get("description")), 1000));
        }
        if (body.containsKey("tags")) {
            sf.setTags(trimMax(body.get("tags") == null ? null : String.valueOf(body.get("tags")), 255));
        }
        sf = fileRepo.save(sf);
        logActivity(sf, "PERMISSION_UPDATE", actor,
                "visibility=" + sf.getVisibility() + (sf.getAllowedRoles() != null ? ", roles=" + sf.getAllowedRoles() : ""));
        platform.audit(actor.email(), actor.role(), "STORAGE_PERMISSIONS_UPDATED", "STORED_FILE", sf.getId(),
                "visibility=" + sf.getVisibility());
        return sf;
    }

    public StoredFile updateFileMetadata(Long fileId, Map<String, Object> body, AuthUser actor) {
        StoredFile sf = fileRepo.findById(fileId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "File not found."));
        if (!canManage(sf, actor)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the file owner or an administrator can edit this file.");
        }
        List<String> changes = new ArrayList<>();
        if (body.containsKey("originalName") && body.get("originalName") != null) {
            String raw = String.valueOf(body.get("originalName")).trim();
            if (!raw.isEmpty()) {
                String currentExt = extensionOf(sf.getOriginalName());
                String sanitized = sanitizeFilename(raw);
                if (extensionOf(sanitized).isEmpty() && !currentExt.isEmpty()) {
                    sanitized = sanitized + currentExt;
                }
                if (!sanitized.equals(sf.getOriginalName())) {
                    changes.add("renamed to " + sanitized);
                    sf.setOriginalName(sanitized);
                }
            }
        }
        if (body.containsKey("category") && body.get("category") != null) {
            StorageCategory nextCat = StorageCategory.fromString(String.valueOf(body.get("category")))
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Invalid storage category."));
            if (nextCat != sf.getCategory()) {
                changes.add("category=" + nextCat.name());
                sf.setCategory(nextCat);
            }
        }
        if (body.containsKey("visibility")) {
            String vis = normalizeVisibility(String.valueOf(body.get("visibility")));
            if (!vis.equals(sf.getVisibility())) changes.add("visibility=" + vis);
            sf.setVisibility(vis);
            if (!"SHARED".equals(vis)) sf.setAllowedRoles(null);
        }
        if (body.containsKey("allowedRoles") && "SHARED".equals(sf.getVisibility())) {
            Object raw = body.get("allowedRoles");
            String csv = raw instanceof Collection<?> col
                    ? String.join(",", col.stream().map(String::valueOf).toList())
                    : String.valueOf(raw == null ? "" : raw);
            String norm = normalizeRoles(csv);
            sf.setAllowedRoles(norm.isEmpty() ? null : norm);
            changes.add("roles=" + (norm.isEmpty() ? "ALL" : norm));
        }
        if (body.containsKey("description")) {
            sf.setDescription(trimMax(body.get("description") == null ? null : String.valueOf(body.get("description")), 1000));
            changes.add("description");
        }
        if (body.containsKey("tags")) {
            sf.setTags(trimMax(body.get("tags") == null ? null : String.valueOf(body.get("tags")), 255));
            changes.add("tags");
        }
        sf = fileRepo.save(sf);
        String detail = changes.isEmpty() ? "Metadata saved" : "Updated: " + String.join(", ", changes);
        logActivity(sf, "EDIT", actor, detail);
        platform.audit(actor.email(), actor.role(), "STORAGE_FILE_EDITED", "STORED_FILE", sf.getId(), detail);
        return sf;
    }

    public StoredFile replaceFileContent(Long fileId, MultipartFile file, String categoryRaw, AuthUser actor) {
        StoredFile sf = fileRepo.findById(fileId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "File not found."));
        if (!canManage(sf, actor)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the file owner or an administrator can replace this file.");
        }
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Replacement file is empty.");
        }
        if (file.getSize() > TelegramStorageService.MAX_UPLOAD_BYTES) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE,
                    "File exceeds the 50 MB Standard Telegram Bot API upload limit.");
        }
        StorageCategory cat = (categoryRaw == null || categoryRaw.isBlank())
                ? sf.getCategory()
                : StorageCategory.fromString(categoryRaw)
                        .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Invalid storage category."));

        String safeName = sanitizeFilename(file.getOriginalFilename());
        String ext = extensionOf(safeName);
        validateExtension(ext, cat);

        byte[] bytes;
        try { bytes = file.getBytes(); }
        catch (IOException e) { throw new ApiException(HttpStatus.BAD_REQUEST, "Could not read replacement file."); }
        if (bytes.length == 0) throw new ApiException(HttpStatus.BAD_REQUEST, "Replacement file is empty.");

        String contentType = safeContentType(file.getContentType(), ext);
        String caption = cat.getChannelName() + " | REPLACED " + safeName + " | by " + actor.email();

        Long oldCloudId = sf.getCloudFileId();
        String oldChannel = sf.getTelegramChannelId();
        Long oldMsgId = sf.getTelegramMessageId();

        MerebCloudClient.CloudUploadResult viaCloud = merebCloud.isConfigured()
                ? merebCloud.upload(bytes, safeName, contentType, cat.name(), sf.getDescription(), sf.getTags(), sf.getVisibility())
                : null;
        if (viaCloud != null) {
            sf.setCloudFileId(viaCloud.cloudFileId());
            sf.setTelegramChannelId("MEREB_CLOUD");
            sf.setTelegramMessageId(viaCloud.cloudFileId());
            sf.setTelegramFileId("mc:" + viaCloud.cloudFileId());
            sf.setTelegramFileUniqueId("mc_" + viaCloud.cloudFileId());
            sf.setTelegramMethod("cloud_hub");
        } else {
            TelegramStorageService.TelegramUploadResult tg = telegram.uploadDocument(bytes, safeName, contentType, cat, caption);
            sf.setCloudFileId(null);
            sf.setTelegramChannelId(tg.channelId());
            sf.setTelegramMessageId(tg.messageId());
            sf.setTelegramFileId(tg.fileId());
            sf.setTelegramFileUniqueId(tg.fileUniqueId());
            sf.setTelegramMethod(tg.method());
        }

        sf.setOriginalName(safeName);
        sf.setContentType(contentType);
        sf.setFileSize(bytes.length);
        sf.setCategory(cat);
        sf.setDownloadAllowedViaBot(bytes.length <= TelegramStorageService.MAX_BOT_DOWNLOAD_BYTES);
        sf.setSha256Hash(crypto.sha256Hex(bytes));
        sf = fileRepo.save(sf);

        boolean oldDeleted = oldCloudId != null
                ? merebCloud.deletePermanent(oldCloudId)
                : telegram.deleteMessage(oldChannel, oldMsgId);
        String detail = "Replaced with " + safeName + " (" + formatBytes(bytes.length)
                + ", oldDeleted=" + oldDeleted + ")";
        logActivity(sf, "REPLACE", actor, detail);
        platform.audit(actor.email(), actor.role(), "STORAGE_FILE_REPLACED", "STORED_FILE", sf.getId(), detail);
        return sf;
    }

    public Map<String, Object> deleteFile(Long fileId, AuthUser actor) {
        StoredFile sf = fileRepo.findById(fileId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "File not found."));
        if (!canManage(sf, actor)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the file owner or an administrator can delete this file.");
        }
        boolean telegramDeleted = deleteRecord(sf, actor);
        return Map.of("deleted", true, "id", fileId, "telegramDeleted", telegramDeleted);
    }

    public boolean deleteFileQuietly(Long fileId, AuthUser actor) {
        if (fileId == null) return false;
        return fileRepo.findById(fileId).map(sf -> deleteRecord(sf, actor)).orElse(false);
    }

    private boolean deleteRecord(StoredFile sf, AuthUser actor) {
        boolean remoteDeleted = sf.getCloudFileId() != null
                ? merebCloud.deletePermanent(sf.getCloudFileId())
                : telegram.deleteMessage(sf.getTelegramChannelId(), sf.getTelegramMessageId());
        logActivity(sf, "DELETE", actor,
                remoteDeleted ? "Deleted from storage and metadata index."
                        : "Removed from metadata index (remote file could not be deleted or was already removed).");
        platform.audit(actor.email(), actor.role(), "STORAGE_FILE_DELETED", "STORED_FILE", sf.getId(),
                sf.getOriginalName() + " (remoteDeleted=" + remoteDeleted + ")");
        fileRepo.delete(sf);
        return remoteDeleted;
    }

    public List<StorageActivityLog> getActivity(AuthUser actor) {
        if (isAdmin(actor)) {
            return activityRepo.findTop100ByOrderByCreatedAtDesc();
        }
        return activityRepo.findTop100ByActorUserIdOrderByCreatedAtDesc(actor.id());
    }

    public List<StorageActivityLog> getFileActivity(Long fileId, AuthUser actor) {
        getAccessibleFile(fileId, actor);
        return activityRepo.findTop40ByStoredFileIdOrderByCreatedAtDesc(fileId);
    }

    public Map<String, Object> getStats(AuthUser actor) {
        List<StoredFile> accessible = listAccessibleFiles(actor, null, null, null, false);
        long totalBytes = accessible.stream().mapToLong(StoredFile::getFileSize).sum();
        long restricted = accessible.stream().filter(f -> !f.isDownloadAllowedViaBot()).count();
        long totalDownloads = accessible.stream().mapToLong(StoredFile::getDownloadCount).sum();

        Map<String, Long> byCategory = new LinkedHashMap<>();
        for (StorageCategory c : StorageCategory.values()) {
            byCategory.put(c.name(), accessible.stream().filter(f -> f.getCategory() == c).count());
        }

        long configuredChannels = telegram.channelStatusMap().values().stream().filter(Boolean::booleanValue).count();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("totalFiles", accessible.size());
        out.put("totalBytes", totalBytes);
        out.put("downloadableFiles", accessible.size() - restricted);
        out.put("restrictedFiles", restricted);
        out.put("totalDownloads", totalDownloads);
        out.put("configuredChannels", configuredChannels);
        out.put("totalChannels", StorageCategory.values().length);
        out.put("botConfigured", telegram.isBotConfigured());
        out.put("byCategory", byCategory);
        return out;
    }

    public boolean canView(StoredFile sf, AuthUser actor) {
        if (actor == null) return "PUBLIC".equalsIgnoreCase(sf.getVisibility());
        if (isAdmin(actor)) return true;
        if (sf.getOwner() != null && sf.getOwner().getId().equals(actor.id())) return true;
        String vis = sf.getVisibility() == null ? "PRIVATE" : sf.getVisibility().toUpperCase();
        if ("PUBLIC".equals(vis)) return true;
        if ("SHARED".equals(vis)) {
            String allowed = sf.getAllowedRoles();
            if (allowed == null || allowed.isBlank()) return true;
            for (String r : allowed.split(",")) {
                if (r.trim().equalsIgnoreCase(actor.role())) return true;
            }
        }
        return false;
    }

    public boolean canManage(StoredFile sf, AuthUser actor) {
        if (actor == null) return false;
        return isAdmin(actor) || (sf.getOwner() != null && sf.getOwner().getId().equals(actor.id()));
    }

    public Map<String, Object> toDto(StoredFile sf, AuthUser actor) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", sf.getId());
        m.put("originalName", sf.getOriginalName());
        m.put("contentType", sf.getContentType());
        m.put("fileSize", sf.getFileSize());
        m.put("category", sf.getCategory().name());
        m.put("categoryLabel", sf.getCategory().getDisplayName());
        m.put("channelName", sf.getCategory().getChannelName());
        m.put("visibility", sf.getVisibility());
        m.put("allowedRoles", sf.getAllowedRoles() == null || sf.getAllowedRoles().isBlank()
                ? List.of()
                : Arrays.stream(sf.getAllowedRoles().split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList());
        m.put("description", Objects.toString(sf.getDescription(), ""));
        m.put("tags", Objects.toString(sf.getTags(), ""));
        m.put("downloadAllowedViaBot", sf.isDownloadAllowedViaBot());
        m.put("downloadRestrictionReason", sf.isDownloadAllowedViaBot() ? ""
                : "Exceeds 20 MB Standard Telegram Bot API download limit. Retrieve from " + sf.getCategory().getChannelName() + ".");
        m.put("sha256Hash", Objects.toString(sf.getSha256Hash(), ""));
        m.put("ownerId", sf.getOwner().getId());
        m.put("ownerEmail", sf.getOwner().getEmail());
        m.put("entityType", sf.getEntityType());
        m.put("entityId", Objects.toString(sf.getEntityId(), ""));
        m.put("downloadCount", sf.getDownloadCount());
        m.put("uploadedAt", sf.getUploadedAt().toString());
        m.put("lastDownloadedAt", sf.getLastDownloadedAt() == null ? "" : sf.getLastDownloadedAt().toString());
        m.put("canManage", canManage(sf, actor));
        // Never expose telegramChannelId or telegramFileId to the browser.
        return m;
    }

    public Map<String, Object> toActivityDto(StorageActivityLog a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", a.getId());
        m.put("storedFileId", a.getStoredFileId());
        m.put("fileName", Objects.toString(a.getFileName(), ""));
        m.put("category", Objects.toString(a.getCategory(), ""));
        m.put("action", a.getAction());
        m.put("actorEmail", Objects.toString(a.getActorEmail(), ""));
        m.put("actorRole", Objects.toString(a.getActorRole(), ""));
        m.put("details", Objects.toString(a.getDetails(), ""));
        m.put("createdAt", a.getCreatedAt().toString());
        return m;
    }

    private void logActivity(StoredFile sf, String action, AuthUser actor, String details) {
        StorageActivityLog log = new StorageActivityLog();
        log.setStoredFileId(sf.getId());
        log.setFileName(sf.getOriginalName());
        log.setCategory(sf.getCategory().name());
        log.setAction(action);
        if (actor != null) {
            log.setActorUserId(actor.id());
            log.setActorEmail(actor.email());
            log.setActorRole(actor.role());
        }
        log.setDetails(details);
        activityRepo.save(log);
    }

    private Set<String> allowedExtensionsFor(StorageCategory category) {
        return switch (category) {
            case IMAGES -> IMG_EXT;
            case VIDEOS -> VID_EXT;
            case CV -> CV_EXT;
            case TENDERS -> TENDER_EXT;
            case BACKUPS -> BACKUP_EXT;
            case DOCUMENTS -> DOC_EXT;
            case MISC -> ALL_SAFE_EXT;
        };
    }

    private void validateExtension(String ext, StorageCategory category) {
        if (ext.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Uploaded file must have a valid file extension.");
        }
        Set<String> allowed = allowedExtensionsFor(category);
        if (!allowed.contains(ext)) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "File type '" + ext + "' is not allowed in " + category.name()
                            + ". Allowed: " + String.join(", ", allowed.stream().sorted().toList()));
        }
    }

    private boolean matchesQuery(StoredFile f, String q) {
        return f.getOriginalName().toLowerCase().contains(q)
                || Objects.toString(f.getDescription(), "").toLowerCase().contains(q)
                || Objects.toString(f.getTags(), "").toLowerCase().contains(q)
                || f.getOwner().getEmail().toLowerCase().contains(q)
                || f.getCategory().name().toLowerCase().contains(q);
    }

    private boolean isAdmin(AuthUser actor) {
        return actor != null && actor.isAny("SUPER_ADMIN");
    }

    private static String normalizeVisibility(String raw) {
        if (raw == null || raw.isBlank()) return "PRIVATE";
        String v = raw.trim().toUpperCase();
        return VALID_VISIBILITIES.contains(v) ? v : "PRIVATE";
    }

    private static String normalizeRoles(String raw) {
        if (raw == null || raw.isBlank()) return "";
        return Arrays.stream(raw.split(","))
                .map(s -> s.trim().toUpperCase())
                .filter(VALID_ROLES::contains)
                .distinct()
                .reduce((a, b) -> a + "," + b)
                .orElse("");
    }

    private static String sanitizeFilename(String raw) {
        String name = Path.of(Objects.requireNonNullElse(raw, "file.bin")).getFileName().toString()
                .replaceAll("[^a-zA-Z0-9._ -]", "_").trim();
        if (name.isEmpty()) return "file.bin";
        return name.length() > 180 ? name.substring(name.length() - 180) : name;
    }

    private static String extensionOf(String name) {
        int dot = name.lastIndexOf('.');
        return dot >= 0 ? name.substring(dot).toLowerCase() : "";
    }

    private static String safeContentType(String reported, String ext) {
        if (reported != null && !reported.isBlank() && !"application/octet-stream".equalsIgnoreCase(reported.trim())) {
            return reported.trim();
        }
        return switch (ext) {
            case ".pdf" -> "application/pdf";
            case ".png" -> "image/png";
            case ".jpg", ".jpeg" -> "image/jpeg";
            case ".webp" -> "image/webp";
            case ".gif" -> "image/gif";
            case ".mp4" -> "video/mp4";
            case ".webm" -> "video/webm";
            case ".txt", ".md" -> "text/plain";
            case ".csv" -> "text/csv";
            case ".json" -> "application/json";
            case ".xml" -> "application/xml";
            case ".zip" -> "application/zip";
            default -> "application/octet-stream";
        };
    }

    private static String trimMax(String value, int max) {
        if (value == null) return null;
        String t = value.trim();
        if (t.isEmpty()) return null;
        return t.length() > max ? t.substring(0, max) : t;
    }

    private static String formatBytes(long bytes) {
        if (bytes >= 1024L * 1024L) return String.format(Locale.US, "%.2f MB", bytes / (1024.0 * 1024.0));
        if (bytes >= 1024L) return String.format(Locale.US, "%.1f KB", bytes / 1024.0);
        return bytes + " B";
    }
}
