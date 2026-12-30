package com.addisbridge.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "stored_files", indexes = {
        @Index(name = "idx_stored_files_category", columnList = "category"),
        @Index(name = "idx_stored_files_owner", columnList = "owner_user_id"),
        @Index(name = "idx_stored_files_visibility", columnList = "visibility")
})
public class StoredFile {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "original_name", nullable = false, length = 255)
    private String originalName;

    @Column(name = "content_type", length = 150)
    private String contentType;

    @Column(name = "file_size", nullable = false)
    private long fileSize;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private StorageCategory category = StorageCategory.DOCUMENTS;

    @Column(nullable = false, length = 20)
    private String visibility = "PRIVATE"; // PRIVATE, SHARED, PUBLIC

    @Column(name = "allowed_roles", length = 300)
    private String allowedRoles;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(length = 255)
    private String tags;

    @Column(name = "telegram_channel_id", nullable = false, length = 80)
    private String telegramChannelId;

    @Column(name = "telegram_message_id", nullable = false)
    private Long telegramMessageId;

    @Column(name = "telegram_file_id", nullable = false, length = 255)
    private String telegramFileId;

    @Column(name = "telegram_file_unique_id", length = 160)
    private String telegramFileUniqueId;

    @Column(name = "telegram_method", nullable = false, length = 30)
    private String telegramMethod = "document";

    @Column(name = "cloud_file_id")
    private Long cloudFileId;

    @Column(name = "download_allowed_via_bot", nullable = false)
    private boolean downloadAllowedViaBot = true;

    @Column(name = "sha256_hash", length = 64)
    private String sha256Hash;

    @ManyToOne
    @JoinColumn(name = "owner_user_id", nullable = false)
    private User owner;

    @Column(name = "entity_type", length = 40)
    private String entityType = "GENERAL"; // GENERAL, APPLICATION, PROFILE, TENDER

    @Column(name = "entity_id", length = 60)
    private String entityId;

    @Column(name = "download_count", nullable = false)
    private long downloadCount = 0;

    @Column(name = "uploaded_at", nullable = false)
    private LocalDateTime uploadedAt = LocalDateTime.now();

    @Column(name = "last_downloaded_at")
    private LocalDateTime lastDownloadedAt;

    public Long getId() { return id; }
    public String getOriginalName() { return originalName; }
    public void setOriginalName(String originalName) { this.originalName = originalName; }
    public String getContentType() { return contentType; }
    public void setContentType(String contentType) { this.contentType = contentType; }
    public long getFileSize() { return fileSize; }
    public void setFileSize(long fileSize) { this.fileSize = fileSize; }
    public StorageCategory getCategory() { return category; }
    public void setCategory(StorageCategory category) { this.category = category; }
    public String getVisibility() { return visibility; }
    public void setVisibility(String visibility) { this.visibility = visibility; }
    public String getAllowedRoles() { return allowedRoles; }
    public void setAllowedRoles(String allowedRoles) { this.allowedRoles = allowedRoles; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getTags() { return tags; }
    public void setTags(String tags) { this.tags = tags; }
    public String getTelegramChannelId() { return telegramChannelId; }
    public void setTelegramChannelId(String telegramChannelId) { this.telegramChannelId = telegramChannelId; }
    public Long getTelegramMessageId() { return telegramMessageId; }
    public void setTelegramMessageId(Long telegramMessageId) { this.telegramMessageId = telegramMessageId; }
    public String getTelegramFileId() { return telegramFileId; }
    public void setTelegramFileId(String telegramFileId) { this.telegramFileId = telegramFileId; }
    public String getTelegramFileUniqueId() { return telegramFileUniqueId; }
    public void setTelegramFileUniqueId(String telegramFileUniqueId) { this.telegramFileUniqueId = telegramFileUniqueId; }
    public String getTelegramMethod() { return telegramMethod; }
    public void setTelegramMethod(String telegramMethod) { this.telegramMethod = telegramMethod; }
    public Long getCloudFileId() { return cloudFileId; }
    public void setCloudFileId(Long cloudFileId) { this.cloudFileId = cloudFileId; }
    public boolean isDownloadAllowedViaBot() { return downloadAllowedViaBot; }
    public void setDownloadAllowedViaBot(boolean downloadAllowedViaBot) { this.downloadAllowedViaBot = downloadAllowedViaBot; }
    public String getSha256Hash() { return sha256Hash; }
    public void setSha256Hash(String sha256Hash) { this.sha256Hash = sha256Hash; }
    public User getOwner() { return owner; }
    public void setOwner(User owner) { this.owner = owner; }
    public String getEntityType() { return entityType; }
    public void setEntityType(String entityType) { this.entityType = entityType; }
    public String getEntityId() { return entityId; }
    public void setEntityId(String entityId) { this.entityId = entityId; }
    public long getDownloadCount() { return downloadCount; }
    public void setDownloadCount(long downloadCount) { this.downloadCount = downloadCount; }
    public LocalDateTime getUploadedAt() { return uploadedAt; }
    public LocalDateTime getLastDownloadedAt() { return lastDownloadedAt; }
    public void setLastDownloadedAt(LocalDateTime lastDownloadedAt) { this.lastDownloadedAt = lastDownloadedAt; }
}
