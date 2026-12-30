package com.addisbridge.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "security_policies")
public class SecurityPolicy {
    @Id
    private Long id = 1L;
    @Column(name = "max_login_attempts", nullable = false)
    private int maxLoginAttempts = 5;
    @Column(name = "lockout_minutes", nullable = false)
    private int lockoutMinutes = 15;
    @Column(name = "min_password_length", nullable = false)
    private int minPasswordLength = 6;
    @Column(name = "require_strong_password", nullable = false)
    private boolean requireStrongPassword = false;
    @Column(name = "session_timeout_hours", nullable = false)
    private int sessionTimeoutHours = 24;
    @Column(name = "rate_limit_per_min", nullable = false)
    private int rateLimitPerMin = 240;
    @Column(name = "ip_allowlist", length = 500)
    private String ipAllowlist = "";
    @Column(name = "ip_blocklist", length = 500)
    private String ipBlocklist = "";
    @Column(name = "two_factor_required_admin", nullable = false)
    private boolean twoFactorRequiredAdmin = false;
    @Column(name = "auto_backup_enabled", nullable = false)
    private boolean autoBackupEnabled = true;
    @Column(name = "data_retention_days", nullable = false)
    private int dataRetentionDays = 2555;
    @Column(name = "updated_by", length = 180)
    private String updatedBy = "SYSTEM";
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public int getMaxLoginAttempts() { return maxLoginAttempts; }
    public void setMaxLoginAttempts(int v) { this.maxLoginAttempts = v; }
    public int getLockoutMinutes() { return lockoutMinutes; }
    public void setLockoutMinutes(int v) { this.lockoutMinutes = v; }
    public int getMinPasswordLength() { return minPasswordLength; }
    public void setMinPasswordLength(int v) { this.minPasswordLength = v; }
    public boolean isRequireStrongPassword() { return requireStrongPassword; }
    public void setRequireStrongPassword(boolean v) { this.requireStrongPassword = v; }
    public int getSessionTimeoutHours() { return sessionTimeoutHours; }
    public void setSessionTimeoutHours(int v) { this.sessionTimeoutHours = v; }
    public int getRateLimitPerMin() { return rateLimitPerMin; }
    public void setRateLimitPerMin(int v) { this.rateLimitPerMin = v; }
    public String getIpAllowlist() { return ipAllowlist; }
    public void setIpAllowlist(String v) { this.ipAllowlist = v; }
    public String getIpBlocklist() { return ipBlocklist; }
    public void setIpBlocklist(String v) { this.ipBlocklist = v; }
    public boolean isTwoFactorRequiredAdmin() { return twoFactorRequiredAdmin; }
    public void setTwoFactorRequiredAdmin(boolean v) { this.twoFactorRequiredAdmin = v; }
    public boolean isAutoBackupEnabled() { return autoBackupEnabled; }
    public void setAutoBackupEnabled(boolean v) { this.autoBackupEnabled = v; }
    public int getDataRetentionDays() { return dataRetentionDays; }
    public void setDataRetentionDays(int v) { this.dataRetentionDays = v; }
    public String getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(String v) { this.updatedBy = v; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime v) { this.updatedAt = v; }
}
