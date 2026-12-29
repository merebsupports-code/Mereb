package com.addisbridge.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity @Table(name = "bid_evaluations", uniqueConstraints = @UniqueConstraint(columnNames = {"bid_id", "evaluator_user_id"}))
public class BidEvaluation {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne @JoinColumn(name = "bid_id", nullable = false)
    private Bid bid;
    @ManyToOne @JoinColumn(name = "evaluator_user_id", nullable = false)
    private User evaluator;
    @Column(name = "technical_score", nullable = false, precision = 5, scale = 2)
    private BigDecimal technicalScore;
    @Column(name = "financial_score", nullable = false, precision = 5, scale = 2)
    private BigDecimal financialScore = BigDecimal.ZERO;
    @Column(columnDefinition = "TEXT")
    private String comments;
    @Column(nullable = false)
    private boolean approved = false;
    @Column(name = "evaluated_at", nullable = false)
    private LocalDateTime evaluatedAt = LocalDateTime.now();

    public Long getId() { return id; }
    public Bid getBid() { return bid; }
    public void setBid(Bid v) { this.bid = v; }
    public User getEvaluator() { return evaluator; }
    public void setEvaluator(User v) { this.evaluator = v; }
    public BigDecimal getTechnicalScore() { return technicalScore; }
    public void setTechnicalScore(BigDecimal v) { this.technicalScore = v; }
    public BigDecimal getFinancialScore() { return financialScore; }
    public void setFinancialScore(BigDecimal v) { this.financialScore = v; }
    public String getComments() { return comments; }
    public void setComments(String v) { this.comments = v; }
    public boolean isApproved() { return approved; }
    public void setApproved(boolean v) { this.approved = v; }
    public LocalDateTime getEvaluatedAt() { return evaluatedAt; }
}
