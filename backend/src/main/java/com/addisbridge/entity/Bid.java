package com.addisbridge.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity @Table(name = "bids", uniqueConstraints = @UniqueConstraint(columnNames = {"tender_id", "bidder_user_id"}))
public class Bid {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "receipt_code", nullable = false, unique = true)
    private String receiptCode;
    @ManyToOne @JoinColumn(name = "tender_id", nullable = false)
    private Tender tender;
    @ManyToOne @JoinColumn(name = "bidder_user_id", nullable = false)
    private User bidder;
    @Column(name = "bidder_name", nullable = false)
    private String bidderName;
    @JsonIgnore @Column(name = "sealed_ciphertext", nullable = false, columnDefinition = "TEXT")
    private String sealedCiphertext;
    @JsonIgnore @Column(name = "sealed_iv", nullable = false)
    private String sealedIv;
    @JsonIgnore @Column(name = "sealed_tag", nullable = false)
    private String sealedTag;
    @Column(name = "bid_hash", nullable = false, length = 64)
    private String bidHash;
    @Column(name = "is_opened", nullable = false)
    private boolean opened = false;
    @Column(name = "integrity_verified")
    private Boolean integrityVerified;
    @Column(name = "financial_amount_etb", precision = 15, scale = 2)
    private BigDecimal financialAmountEtb;
    @Column(name = "technical_proposal", columnDefinition = "TEXT")
    private String technicalProposal;
    @Column(name = "delivery_days")
    private Integer deliveryDays;
    @Column(name = "technical_score", precision = 5, scale = 2)
    private BigDecimal technicalScore;
    @Column(name = "financial_score", precision = 5, scale = 2)
    private BigDecimal financialScore;
    @Column(name = "combined_score", precision = 5, scale = 2)
    private BigDecimal combinedScore;
    @Column(name = "rank_position")
    private Integer rankPosition;
    @Column(nullable = false)
    private String status = "SEALED";
    @Column(name = "submitted_at", nullable = false)
    private LocalDateTime submittedAt = LocalDateTime.now();

    public Long getId() { return id; }
    public String getReceiptCode() { return receiptCode; }
    public void setReceiptCode(String v) { this.receiptCode = v; }
    public Tender getTender() { return tender; }
    public void setTender(Tender v) { this.tender = v; }
    public User getBidder() { return bidder; }
    public void setBidder(User v) { this.bidder = v; }
    public String getBidderName() { return bidderName; }
    public void setBidderName(String v) { this.bidderName = v; }
    public String getSealedCiphertext() { return sealedCiphertext; }
    public void setSealedCiphertext(String v) { this.sealedCiphertext = v; }
    public String getSealedIv() { return sealedIv; }
    public void setSealedIv(String v) { this.sealedIv = v; }
    public String getSealedTag() { return sealedTag; }
    public void setSealedTag(String v) { this.sealedTag = v; }
    public String getBidHash() { return bidHash; }
    public void setBidHash(String v) { this.bidHash = v; }
    public boolean isOpened() { return opened; }
    public void setOpened(boolean v) { this.opened = v; }
    public Boolean getIntegrityVerified() { return integrityVerified; }
    public void setIntegrityVerified(Boolean v) { this.integrityVerified = v; }
    public BigDecimal getFinancialAmountEtb() { return financialAmountEtb; }
    public void setFinancialAmountEtb(BigDecimal v) { this.financialAmountEtb = v; }
    public String getTechnicalProposal() { return technicalProposal; }
    public void setTechnicalProposal(String v) { this.technicalProposal = v; }
    public Integer getDeliveryDays() { return deliveryDays; }
    public void setDeliveryDays(Integer v) { this.deliveryDays = v; }
    public BigDecimal getTechnicalScore() { return technicalScore; }
    public void setTechnicalScore(BigDecimal v) { this.technicalScore = v; }
    public BigDecimal getFinancialScore() { return financialScore; }
    public void setFinancialScore(BigDecimal v) { this.financialScore = v; }
    public BigDecimal getCombinedScore() { return combinedScore; }
    public void setCombinedScore(BigDecimal v) { this.combinedScore = v; }
    public Integer getRankPosition() { return rankPosition; }
    public void setRankPosition(Integer v) { this.rankPosition = v; }
    public String getStatus() { return status; }
    public void setStatus(String v) { this.status = v; }
    public LocalDateTime getSubmittedAt() { return submittedAt; }
}
