package com.addisbridge.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "security_role_profiles")
public class SecurityRoleProfile {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, unique = true, length = 50)
    private String code;
    @Column(name = "display_name", nullable = false, length = 100)
    private String displayName;
    @Column(length = 255)
    private String description;
    @Column(name = "feature_perms_json", nullable = false, columnDefinition = "TEXT")
    private String featurePermsJson = "{}";
    @Column(name = "custom_perms_json", columnDefinition = "TEXT")
    private String customPermsJson = "[]";
    @Column(name = "org_isolated", nullable = false)
    private boolean orgIsolated = true;
    @Column(name = "updated_by", length = 180)
    private String updatedBy = "SYSTEM";
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    public Long getId() { return id; }
    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public String getDisplayName() { return displayName; }
    public void setDisplayName(String displayName) { this.displayName = displayName; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getFeaturePermsJson() { return featurePermsJson; }
    public void setFeaturePermsJson(String featurePermsJson) { this.featurePermsJson = featurePermsJson; }
    public String getCustomPermsJson() { return customPermsJson; }
    public void setCustomPermsJson(String customPermsJson) { this.customPermsJson = customPermsJson; }
    public boolean isOrgIsolated() { return orgIsolated; }
    public void setOrgIsolated(boolean orgIsolated) { this.orgIsolated = orgIsolated; }
    public String getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(String updatedBy) { this.updatedBy = updatedBy; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
