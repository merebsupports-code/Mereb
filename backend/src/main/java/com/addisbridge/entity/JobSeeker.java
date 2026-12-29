package com.addisbridge.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "job_seekers")
public class JobSeeker {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @OneToOne @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;
    private String headline;
    @Column(columnDefinition = "TEXT")
    private String skills;
    private String education;
    @Column(name = "experience_years")
    private int experienceYears = 0;
    @Column(name = "cv_file_path")
    private String cvFilePath;
    @Column(name = "expected_salary_etb", precision = 15, scale = 2)
    private BigDecimal expectedSalaryEtb = BigDecimal.ZERO;

    public Long getId() { return id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getHeadline() { return headline; }
    public void setHeadline(String headline) { this.headline = headline; }
    public String getSkills() { return skills; }
    public void setSkills(String skills) { this.skills = skills; }
    public String getEducation() { return education; }
    public void setEducation(String education) { this.education = education; }
    public int getExperienceYears() { return experienceYears; }
    public void setExperienceYears(int experienceYears) { this.experienceYears = experienceYears; }
    public String getCvFilePath() { return cvFilePath; }
    public void setCvFilePath(String cvFilePath) { this.cvFilePath = cvFilePath; }
    public BigDecimal getExpectedSalaryEtb() { return expectedSalaryEtb; }
    public void setExpectedSalaryEtb(BigDecimal v) { this.expectedSalaryEtb = v; }
}
