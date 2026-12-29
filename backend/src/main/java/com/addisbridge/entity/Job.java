package com.addisbridge.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity @Table(name = "jobs")
public class Job {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "ref_code", nullable = false, unique = true, length = 40)
    private String refCode;
    @ManyToOne @JoinColumn(name = "posted_by_user_id", nullable = false)
    private User postedBy;
    @ManyToOne @JoinColumn(name = "category_id")
    private JobCategory category;
    @Column(nullable = false, length = 200)
    private String title;
    @Column(name = "organization_name", nullable = false)
    private String organizationName;
    @Column(name = "employment_type", nullable = false)
    private String employmentType = "FULL_TIME";
    @Column(name = "work_mode", nullable = false)
    private String workMode = "ON_SITE";
    private String region = "Addis Ababa";
    @Column(name = "salary_min_etb", precision = 15, scale = 2)
    private BigDecimal salaryMinEtb = BigDecimal.ZERO;
    @Column(name = "salary_max_etb", precision = 15, scale = 2)
    private BigDecimal salaryMaxEtb = BigDecimal.ZERO;
    private int vacancies = 1;
    @Column(name = "skills_required", columnDefinition = "TEXT")
    private String skillsRequired;
    @Column(nullable = false, columnDefinition = "TEXT")
    private String description;
    @Column(columnDefinition = "TEXT")
    private String requirements;
    @Column(nullable = false)
    private LocalDate deadline;
    @Column(nullable = false)
    private String status = "OPEN";
    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public Long getId() { return id; }
    public String getRefCode() { return refCode; }
    public void setRefCode(String v) { this.refCode = v; }
    public User getPostedBy() { return postedBy; }
    public void setPostedBy(User v) { this.postedBy = v; }
    public JobCategory getCategory() { return category; }
    public void setCategory(JobCategory v) { this.category = v; }
    public String getTitle() { return title; }
    public void setTitle(String v) { this.title = v; }
    public String getOrganizationName() { return organizationName; }
    public void setOrganizationName(String v) { this.organizationName = v; }
    public String getEmploymentType() { return employmentType; }
    public void setEmploymentType(String v) { this.employmentType = v; }
    public String getWorkMode() { return workMode; }
    public void setWorkMode(String v) { this.workMode = v; }
    public String getRegion() { return region; }
    public void setRegion(String v) { this.region = v; }
    public BigDecimal getSalaryMinEtb() { return salaryMinEtb; }
    public void setSalaryMinEtb(BigDecimal v) { this.salaryMinEtb = v; }
    public BigDecimal getSalaryMaxEtb() { return salaryMaxEtb; }
    public void setSalaryMaxEtb(BigDecimal v) { this.salaryMaxEtb = v; }
    public int getVacancies() { return vacancies; }
    public void setVacancies(int v) { this.vacancies = v; }
    public String getSkillsRequired() { return skillsRequired; }
    public void setSkillsRequired(String v) { this.skillsRequired = v; }
    public String getDescription() { return description; }
    public void setDescription(String v) { this.description = v; }
    public String getRequirements() { return requirements; }
    public void setRequirements(String v) { this.requirements = v; }
    public LocalDate getDeadline() { return deadline; }
    public void setDeadline(LocalDate v) { this.deadline = v; }
    public String getStatus() { return status; }
    public void setStatus(String v) { this.status = v; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
