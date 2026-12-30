package com.addisbridge.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity @Table(name = "job_applications", uniqueConstraints = @UniqueConstraint(columnNames = {"job_id", "applicant_user_id"}))
public class JobApplication {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne @JoinColumn(name = "job_id", nullable = false)
    private Job job;
    @ManyToOne @JoinColumn(name = "applicant_user_id", nullable = false)
    private User applicant;
    @Column(name = "cover_letter", columnDefinition = "TEXT")
    private String coverLetter;
    @Column(name = "expected_salary_etb", precision = 15, scale = 2)
    private BigDecimal expectedSalaryEtb = BigDecimal.ZERO;
    @Column(name = "cv_original_name")
    private String cvOriginalName;
    @Column(name = "cv_stored_name")
    private String cvStoredName;
    @Column(name = "cv_storage_file_id")
    private Long cvStorageFileId;
    @Column(name = "interview_at")
    private String interviewAt;
    @Column(name = "interview_notes", columnDefinition = "TEXT")
    private String interviewNotes;
    @Column(nullable = false)
    private String status = "SUBMITTED";
    @Column(name = "applied_at", nullable = false)
    private LocalDateTime appliedAt = LocalDateTime.now();

    public Long getId() { return id; }
    public Job getJob() { return job; }
    public void setJob(Job v) { this.job = v; }
    public User getApplicant() { return applicant; }
    public void setApplicant(User v) { this.applicant = v; }
    public String getCoverLetter() { return coverLetter; }
    public void setCoverLetter(String v) { this.coverLetter = v; }
    public BigDecimal getExpectedSalaryEtb() { return expectedSalaryEtb; }
    public void setExpectedSalaryEtb(BigDecimal v) { this.expectedSalaryEtb = v; }
    public String getCvOriginalName() { return cvOriginalName; }
    public void setCvOriginalName(String v) { this.cvOriginalName = v; }
    public String getCvStoredName() { return cvStoredName; }
    public void setCvStoredName(String v) { this.cvStoredName = v; }
    public Long getCvStorageFileId() { return cvStorageFileId; }
    public void setCvStorageFileId(Long v) { this.cvStorageFileId = v; }
    public String getInterviewAt() { return interviewAt; }
    public void setInterviewAt(String v) { this.interviewAt = v; }
    public String getInterviewNotes() { return interviewNotes; }
    public void setInterviewNotes(String v) { this.interviewNotes = v; }
    public String getStatus() { return status; }
    public void setStatus(String v) { this.status = v; }
    public LocalDateTime getAppliedAt() { return appliedAt; }
}
