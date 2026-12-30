package com.addisbridge.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "security_privacy_requests")
public class SecurityPrivacyRequest {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne @JoinColumn(name = "user_id", nullable = false)
    private User user;
    @Column(name = "request_type", nullable = false, length = 40)
    private String requestType; // DATA_EXPORT, CORRECTION, DELETION
    @Column(columnDefinition = "TEXT")
    private String details;
    @Column(nullable = false, length = 20)
    private String status = "PENDING"; // PENDING, APPROVED, COMPLETED, REJECTED
    @Column(name = "handled_by", length = 180)
    private String handledBy;
    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public Long getId() { return id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getRequestType() { return requestType; }
    public void setRequestType(String v) { this.requestType = v; }
    public String getDetails() { return details; }
    public void setDetails(String v) { this.details = v; }
    public String getStatus() { return status; }
    public void setStatus(String v) { this.status = v; }
    public String getHandledBy() { return handledBy; }
    public void setHandledBy(String v) { this.handledBy = v; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
