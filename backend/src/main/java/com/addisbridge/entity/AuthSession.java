package com.addisbridge.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity @Table(name = "auth_sessions")
public class AuthSession {
    @Id @Column(name = "token_jti", length = 80)
    private String tokenJti;
    @ManyToOne @JoinColumn(name = "user_id", nullable = false)
    private User user;
    @Column(name = "device_info")
    private String deviceInfo;
    @Column(name = "ip_address", length = 64)
    private String ipAddress;
    @Column(name = "last_seen_at")
    private LocalDateTime lastSeenAt = LocalDateTime.now();
    @Column(nullable = false)
    private boolean revoked = false;
    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;
    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public String getTokenJti() { return tokenJti; }
    public void setTokenJti(String v) { this.tokenJti = v; }
    public User getUser() { return user; }
    public void setUser(User v) { this.user = v; }
    public String getDeviceInfo() { return deviceInfo; }
    public void setDeviceInfo(String v) { this.deviceInfo = v; }
    public String getIpAddress() { return ipAddress; }
    public void setIpAddress(String v) { this.ipAddress = v; }
    public LocalDateTime getLastSeenAt() { return lastSeenAt; }
    public void setLastSeenAt(LocalDateTime v) { this.lastSeenAt = v; }
    public boolean isRevoked() { return revoked; }
    public void setRevoked(boolean v) { this.revoked = v; }
    public LocalDateTime getExpiresAt() { return expiresAt; }
    public void setExpiresAt(LocalDateTime v) { this.expiresAt = v; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
