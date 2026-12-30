package com.addisbridge.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "security_login_events")
public class SecurityLoginEvent {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "user_id")
    private Long userId;
    @Column(nullable = false, length = 180)
    private String identifier;
    @Column(name = "ip_address", length = 64)
    private String ipAddress;
    @Column(name = "device_name", length = 120)
    private String deviceName;
    @Column(nullable = false, length = 24)
    private String status; // SUCCESS, FAILED, LOCKED, 2FA_REQUIRED, 2FA_FAILED
    @Column(nullable = false)
    private boolean suspicious = false;
    @Column(length = 255)
    private String note;
    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public void setUserId(Long v) { this.userId = v; }
    public String getIdentifier() { return identifier; }
    public void setIdentifier(String v) { this.identifier = v; }
    public String getIpAddress() { return ipAddress; }
    public void setIpAddress(String v) { this.ipAddress = v; }
    public String getDeviceName() { return deviceName; }
    public void setDeviceName(String v) { this.deviceName = v; }
    public String getStatus() { return status; }
    public void setStatus(String v) { this.status = v; }
    public boolean isSuspicious() { return suspicious; }
    public void setSuspicious(boolean v) { this.suspicious = v; }
    public String getNote() { return note; }
    public void setNote(String v) { this.note = v; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
