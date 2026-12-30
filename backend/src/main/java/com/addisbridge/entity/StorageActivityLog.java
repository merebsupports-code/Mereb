package com.addisbridge.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "storage_activity_logs", indexes = {
        @Index(name = "idx_storage_act_file", columnList = "stored_file_id"),
        @Index(name = "idx_storage_act_actor", columnList = "actor_user_id")
})
public class StorageActivityLog {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "stored_file_id")
    private Long storedFileId;

    @Column(name = "file_name", length = 255)
    private String fileName;

    @Column(length = 30)
    private String category;

    @Column(nullable = false, length = 40)
    private String action; // UPLOAD, DOWNLOAD, DOWNLOAD_BLOCKED, DELETE, PERMISSION_UPDATE

    @Column(name = "actor_user_id")
    private Long actorUserId;

    @Column(name = "actor_email", length = 180)
    private String actorEmail;

    @Column(name = "actor_role", length = 50)
    private String actorRole;

    @Column(columnDefinition = "TEXT")
    private String details;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public Long getId() { return id; }
    public Long getStoredFileId() { return storedFileId; }
    public void setStoredFileId(Long storedFileId) { this.storedFileId = storedFileId; }
    public String getFileName() { return fileName; }
    public void setFileName(String fileName) { this.fileName = fileName; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }
    public Long getActorUserId() { return actorUserId; }
    public void setActorUserId(Long actorUserId) { this.actorUserId = actorUserId; }
    public String getActorEmail() { return actorEmail; }
    public void setActorEmail(String actorEmail) { this.actorEmail = actorEmail; }
    public String getActorRole() { return actorRole; }
    public void setActorRole(String actorRole) { this.actorRole = actorRole; }
    public String getDetails() { return details; }
    public void setDetails(String details) { this.details = details; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
