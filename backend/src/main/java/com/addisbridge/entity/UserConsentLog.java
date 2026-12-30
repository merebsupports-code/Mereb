package com.addisbridge.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "user_consent_logs")
public class UserConsentLog {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne @JoinColumn(name = "user_id", nullable = false)
    private User user;
    @Column(name = "consent_type", nullable = false, length = 50)
    private String consentType; // PRIVACY_POLICY, TERMS, DATA_PROCESSING
    @Column(name = "policy_version", nullable = false, length = 20)
    private String policyVersion = "2026.1";
    @Column(nullable = false)
    private boolean accepted = true;
    @Column(name = "ip_address", length = 64)
    private String ipAddress;
    @Column(name = "recorded_at", nullable = false)
    private LocalDateTime recordedAt = LocalDateTime.now();

    public Long getId() { return id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getConsentType() { return consentType; }
    public void setConsentType(String v) { this.consentType = v; }
    public String getPolicyVersion() { return policyVersion; }
    public void setPolicyVersion(String v) { this.policyVersion = v; }
    public boolean isAccepted() { return accepted; }
    public void setAccepted(boolean v) { this.accepted = v; }
    public String getIpAddress() { return ipAddress; }
    public void setIpAddress(String v) { this.ipAddress = v; }
    public LocalDateTime getRecordedAt() { return recordedAt; }
}
