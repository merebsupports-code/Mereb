package com.addisbridge.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity @Table(name = "bid_awards")
public class BidAward {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "award_ref", nullable = false, unique = true)
    private String awardRef;
    @OneToOne @JoinColumn(name = "tender_id", nullable = false, unique = true)
    private Tender tender;
    @ManyToOne @JoinColumn(name = "bid_id", nullable = false)
    private Bid bid;
    @ManyToOne @JoinColumn(name = "winner_user_id", nullable = false)
    private User winner;
    @Column(name = "awarded_amount_etb", nullable = false, precision = 15, scale = 2)
    private BigDecimal awardedAmountEtb;
    @Column(columnDefinition = "TEXT")
    private String justification;
    @Column(name = "award_letter", nullable = false, columnDefinition = "TEXT")
    private String awardLetter;
    @Column(name = "award_hash", nullable = false, length = 64)
    private String awardHash;
    @Column(name = "implementation_status", nullable = false)
    private String implementationStatus = "INITIATED";
    @Column(name = "awarded_at", nullable = false)
    private LocalDateTime awardedAt = LocalDateTime.now();

    public Long getId() { return id; }
    public String getAwardRef() { return awardRef; }
    public void setAwardRef(String v) { this.awardRef = v; }
    public Tender getTender() { return tender; }
    public void setTender(Tender v) { this.tender = v; }
    public Bid getBid() { return bid; }
    public void setBid(Bid v) { this.bid = v; }
    public User getWinner() { return winner; }
    public void setWinner(User v) { this.winner = v; }
    public BigDecimal getAwardedAmountEtb() { return awardedAmountEtb; }
    public void setAwardedAmountEtb(BigDecimal v) { this.awardedAmountEtb = v; }
    public String getJustification() { return justification; }
    public void setJustification(String v) { this.justification = v; }
    public String getAwardLetter() { return awardLetter; }
    public void setAwardLetter(String v) { this.awardLetter = v; }
    public String getAwardHash() { return awardHash; }
    public void setAwardHash(String v) { this.awardHash = v; }
    public String getImplementationStatus() { return implementationStatus; }
    public void setImplementationStatus(String v) { this.implementationStatus = v; }
    public LocalDateTime getAwardedAt() { return awardedAt; }
}
