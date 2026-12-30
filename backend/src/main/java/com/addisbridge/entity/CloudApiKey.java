package com.addisbridge.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "cloud_api_keys")
public class CloudApiKey {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "project_name", nullable = false, length = 120)
    private String projectName;
    @Column(name = "key_prefix", nullable = false, length = 24)
    private String keyPrefix;
    @Column(name = "key_hash", nullable = false, unique = true, length = 64)
    private String keyHash;
    @Column(nullable = false, length = 80)
    private String scopes = "READ,WRITE,DELETE"; // READ, WRITE, DELETE
    @Column(name = "allowed_categories", nullable = false, length = 200)
    private String allowedCategories = "ALL";
    @Column(nullable = false)
    private boolean active = true;
    @Column(name = "request_count", nullable = false)
    private long requestCount = 0L;
    @Column(name = "last_used_at")
    private LocalDateTime lastUsedAt;
    @Column(name = "created_by", length = 180)
    private String createdBy;
    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public Long getId() { return id; }
    public String getProjectName() { return projectName; }
    public void setProjectName(String v) { this.projectName = v; }
    public String getKeyPrefix() { return keyPrefix; }
    public void setKeyPrefix(String v) { this.keyPrefix = v; }
    public String getKeyHash() { return keyHash; }
    public void setKeyHash(String v) { this.keyHash = v; }
    public String getScopes() { return scopes; }
    public void setScopes(String v) { this.scopes = v; }
    public String getAllowedCategories() { return allowedCategories; }
    public void setAllowedCategories(String v) { this.allowedCategories = v; }
    public boolean isActive() { return active; }
    public void setActive(boolean v) { this.active = v; }
    public long getRequestCount() { return requestCount; }
    public void setRequestCount(long v) { this.requestCount = v; }
    public LocalDateTime getLastUsedAt() { return lastUsedAt; }
    public void setLastUsedAt(LocalDateTime v) { this.lastUsedAt = v; }
    public String getCreatedBy() { return createdBy; }
    public void setCreatedBy(String v) { this.createdBy = v; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
