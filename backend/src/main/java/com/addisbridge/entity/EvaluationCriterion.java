package com.addisbridge.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity @Table(name = "evaluation_criteria")
public class EvaluationCriterion {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne @JoinColumn(name = "tender_id", nullable = false)
    private Tender tender;
    @Column(name = "criterion_type", nullable = false)
    private String criterionType = "TECHNICAL";
    @Column(nullable = false)
    private String title;
    @Column(name = "max_score", nullable = false, precision = 5, scale = 2)
    private BigDecimal maxScore;

    public Long getId() { return id; }
    public Tender getTender() { return tender; }
    public void setTender(Tender v) { this.tender = v; }
    public String getCriterionType() { return criterionType; }
    public void setCriterionType(String v) { this.criterionType = v; }
    public String getTitle() { return title; }
    public void setTitle(String v) { this.title = v; }
    public BigDecimal getMaxScore() { return maxScore; }
    public void setMaxScore(BigDecimal v) { this.maxScore = v; }
}
