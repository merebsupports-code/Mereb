package com.addisbridge.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "institutions")
public class Institution {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @OneToOne @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;
    @Column(name = "institution_name", nullable = false)
    private String institutionName;
    @Column(name = "ministry_sector")
    private String ministrySector;
    @Column(name = "official_code")
    private String officialCode;
    @Column(name = "verification_status", nullable = false)
    private String verificationStatus = "PENDING";

    public Long getId() { return id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getInstitutionName() { return institutionName; }
    public void setInstitutionName(String institutionName) { this.institutionName = institutionName; }
    public String getMinistrySector() { return ministrySector; }
    public void setMinistrySector(String ministrySector) { this.ministrySector = ministrySector; }
    public String getOfficialCode() { return officialCode; }
    public void setOfficialCode(String officialCode) { this.officialCode = officialCode; }
    public String getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(String v) { this.verificationStatus = v; }
}
