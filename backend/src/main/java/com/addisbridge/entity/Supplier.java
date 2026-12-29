package com.addisbridge.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "suppliers")
public class Supplier {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @OneToOne @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;
    @Column(name = "company_name", nullable = false)
    private String companyName;
    @Column(name = "tin_number")
    private String tinNumber;
    @Column(name = "license_no")
    private String licenseNo;
    private String category;
    @Column(name = "verification_status", nullable = false)
    private String verificationStatus = "PENDING";

    public Long getId() { return id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }
    public String getTinNumber() { return tinNumber; }
    public void setTinNumber(String tinNumber) { this.tinNumber = tinNumber; }
    public String getLicenseNo() { return licenseNo; }
    public void setLicenseNo(String licenseNo) { this.licenseNo = licenseNo; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(String v) { this.verificationStatus = v; }
}
