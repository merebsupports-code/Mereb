package com.addisbridge.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity @Table(name = "evaluation_committees", uniqueConstraints = @UniqueConstraint(columnNames = {"tender_id", "evaluator_user_id"}))
public class EvaluationCommittee {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne @JoinColumn(name = "tender_id", nullable = false)
    private Tender tender;
    @ManyToOne @JoinColumn(name = "evaluator_user_id", nullable = false)
    private User evaluator;
    @Column(name = "committee_role", nullable = false)
    private String committeeRole = "Member";
    @Column(name = "assigned_at", nullable = false)
    private LocalDateTime assignedAt = LocalDateTime.now();

    public Long getId() { return id; }
    public Tender getTender() { return tender; }
    public void setTender(Tender v) { this.tender = v; }
    public User getEvaluator() { return evaluator; }
    public void setEvaluator(User v) { this.evaluator = v; }
    public String getCommitteeRole() { return committeeRole; }
    public void setCommitteeRole(String v) { this.committeeRole = v; }
    public LocalDateTime getAssignedAt() { return assignedAt; }
}
