package com.addisbridge.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "user_privacy_prefs")
public class UserPrivacyPref {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @OneToOne @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;
    @Column(name = "profile_visibility", nullable = false, length = 30)
    private String profileVisibility = "EMPLOYERS_ONLY";
    @Column(name = "cv_visibility", nullable = false, length = 30)
    private String cvVisibility = "APPLIED_ONLY";
    @Column(name = "contact_visibility", nullable = false, length = 30)
    private String contactVisibility = "EMPLOYERS_ONLY";
    @Column(name = "hide_salary", nullable = false)
    private boolean hideSalary = true;
    @Column(name = "alert_login", nullable = false)
    private boolean alertLogin = true;
    @Column(name = "alert_password", nullable = false)
    private boolean alertPassword = true;
    @Column(name = "alert_new_device", nullable = false)
    private boolean alertNewDevice = true;
    @Column(name = "alert_unauthorized", nullable = false)
    private boolean alertUnauthorized = true;
    @Column(name = "consent_data_processing", nullable = false)
    private boolean consentDataProcessing = true;
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    public Long getId() { return id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getProfileVisibility() { return profileVisibility; }
    public void setProfileVisibility(String v) { this.profileVisibility = v; }
    public String getCvVisibility() { return cvVisibility; }
    public void setCvVisibility(String v) { this.cvVisibility = v; }
    public String getContactVisibility() { return contactVisibility; }
    public void setContactVisibility(String v) { this.contactVisibility = v; }
    public boolean isHideSalary() { return hideSalary; }
    public void setHideSalary(boolean v) { this.hideSalary = v; }
    public boolean isAlertLogin() { return alertLogin; }
    public void setAlertLogin(boolean v) { this.alertLogin = v; }
    public boolean isAlertPassword() { return alertPassword; }
    public void setAlertPassword(boolean v) { this.alertPassword = v; }
    public boolean isAlertNewDevice() { return alertNewDevice; }
    public void setAlertNewDevice(boolean v) { this.alertNewDevice = v; }
    public boolean isAlertUnauthorized() { return alertUnauthorized; }
    public void setAlertUnauthorized(boolean v) { this.alertUnauthorized = v; }
    public boolean isConsentDataProcessing() { return consentDataProcessing; }
    public void setConsentDataProcessing(boolean v) { this.consentDataProcessing = v; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime v) { this.updatedAt = v; }
}
