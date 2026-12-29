package com.addisbridge.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity @Table(name = "bid_documents")
public class BidDocument {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne @JoinColumn(name = "bid_id", nullable = false)
    private Bid bid;
    @Column(name = "doc_type", nullable = false)
    private String docType = "TECHNICAL";
    @Column(name = "original_name", nullable = false)
    private String originalName;
    @Column(name = "stored_name", nullable = false)
    private String storedName;
    @Column(name = "file_size", nullable = false)
    private long fileSize;
    @Column(name = "is_sealed", nullable = false)
    private boolean sealed = true;
    @Column(name = "uploaded_at", nullable = false)
    private LocalDateTime uploadedAt = LocalDateTime.now();

    public Long getId() { return id; }
    public Bid getBid() { return bid; }
    public void setBid(Bid v) { this.bid = v; }
    public String getDocType() { return docType; }
    public void setDocType(String v) { this.docType = v; }
    public String getOriginalName() { return originalName; }
    public void setOriginalName(String v) { this.originalName = v; }
    public String getStoredName() { return storedName; }
    public void setStoredName(String v) { this.storedName = v; }
    public long getFileSize() { return fileSize; }
    public void setFileSize(long v) { this.fileSize = v; }
    public boolean isSealed() { return sealed; }
    public void setSealed(boolean v) { this.sealed = v; }
    public LocalDateTime getUploadedAt() { return uploadedAt; }
}
