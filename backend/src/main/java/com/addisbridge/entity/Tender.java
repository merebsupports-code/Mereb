package com.addisbridge.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity @Table(name = "tenders")
public class Tender {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "ref_code", nullable = false, unique = true)
    private String refCode;
    @ManyToOne @JoinColumn(name = "created_by_user_id", nullable = false)
    private User createdBy;
    @Column(nullable = false, length = 220)
    private String title;
    @Column(name = "entity_name", nullable = false)
    private String entityName;
    private String category = "General";
    @Column(name = "procurement_type", nullable = false)
    private String procurementType = "GOODS";
    private String region = "Addis Ababa";
    @Column(name = "estimated_budget_etb", nullable = false, precision = 15, scale = 2)
    private BigDecimal estimatedBudgetEtb;
    @Column(name = "bid_security_etb", nullable = false, precision = 15, scale = 2)
    private BigDecimal bidSecurityEtb = BigDecimal.ZERO;
    @Column(name = "technical_weight", nullable = false)
    private int technicalWeight = 70;
    @Column(name = "financial_weight", nullable = false)
    private int financialWeight = 30;
    @Column(nullable = false, columnDefinition = "TEXT")
    private String description;
    @Column(columnDefinition = "TEXT")
    private String requirements;
    @Column(nullable = false)
    private LocalDateTime deadline;
    @Column(name = "is_sealed", nullable = false)
    private boolean sealed = true;
    @Column(nullable = false)
    private String status = "PUBLISHED";
    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public Long getId() { return id; }
    public String getRefCode() { return refCode; }
    public void setRefCode(String v) { this.refCode = v; }
    public User getCreatedBy() { return createdBy; }
    public void setCreatedBy(User v) { this.createdBy = v; }
    public String getTitle() { return title; }
    public void setTitle(String v) { this.title = v; }
    public String getEntityName() { return entityName; }
    public void setEntityName(String v) { this.entityName = v; }
    public String getCategory() { return category; }
    public void setCategory(String v) { this.category = v; }
    public String getProcurementType() { return procurementType; }
    public void setProcurementType(String v) { this.procurementType = v; }
    public String getRegion() { return region; }
    public void setRegion(String v) { this.region = v; }
    public BigDecimal getEstimatedBudgetEtb() { return estimatedBudgetEtb; }
    public void setEstimatedBudgetEtb(BigDecimal v) { this.estimatedBudgetEtb = v; }
    public BigDecimal getBidSecurityEtb() { return bidSecurityEtb; }
    public void setBidSecurityEtb(BigDecimal v) { this.bidSecurityEtb = v; }
    public int getTechnicalWeight() { return technicalWeight; }
    public void setTechnicalWeight(int v) { this.technicalWeight = v; }
    public int getFinancialWeight() { return financialWeight; }
    public void setFinancialWeight(int v) { this.financialWeight = v; }
    public String getDescription() { return description; }
    public void setDescription(String v) { this.description = v; }
    public String getRequirements() { return requirements; }
    public void setRequirements(String v) { this.requirements = v; }
    public LocalDateTime getDeadline() { return deadline; }
    public void setDeadline(LocalDateTime v) { this.deadline = v; }
    public boolean isSealed() { return sealed; }
    public void setSealed(boolean v) { this.sealed = v; }
    public String getStatus() { return status; }
    public void setStatus(String v) { this.status = v; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
