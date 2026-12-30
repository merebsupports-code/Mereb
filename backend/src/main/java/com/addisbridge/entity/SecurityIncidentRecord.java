package com.addisbridge.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "security_incident_records")
public class SecurityIncidentRecord {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, length = 180)
    private String title;
    @Column(nullable = false, length = 40)
    private String severity = "MEDIUM"; // LOW, MEDIUM, HIGH, CRITICAL
    @Column(nullable = false, length = 30)
    private String status = "OPEN"; // OPEN, INVESTIGATING, RESOLVED
    @Column(name = "affected_email", length = 180)
    private String affectedEmail;
    @Column(name = "ip_address", length = 64)
    private String ipAddress;
    @Column(columnDefinition = "TEXT")
    private String details;
    @Column(name = "reported_by", length = 180)
    private String reportedBy = "SYSTEM";
    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
    @Column(name = "resolved_at")
    private LocalDateTime resolvedAt;

    public Long getId() { return id; }
    public String getTitle() { return title; }
    public void setTitle(String v) { this.title = v; }
    public String getSeverity() { return severity; }
    public void setSeverity(String v) { this.severity = v; }
    public String getStatus() { return status; }
    public void setStatus(String v) { this.status = v; }
    public String getAffectedEmail() { return affectedEmail; }
    public void setAffectedEmail(String v) { this.affectedEmail = v; }
    public String getIpAddress() { return ipAddress; }
    public void setIpAddress(String v) { this.ipAddress = v; }
    public String getDetails() { return details; }
    public void setDetails(String v) { this.details = v; }
    public String getReportedBy() { return reportedBy; }
    public void setReportedBy(String v) { this.reportedBy = v; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getResolvedAt() { return resolvedAt; }
    public void setResolvedAt(LocalDateTime v) { this.resolvedAt = v; }
}
