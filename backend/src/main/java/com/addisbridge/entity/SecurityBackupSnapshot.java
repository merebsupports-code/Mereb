package com.addisbridge.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "security_backup_snapshots")
public class SecurityBackupSnapshot {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "backup_code", nullable = false, unique = true, length = 60)
    private String backupCode;
    @Column(name = "file_name", nullable = false, length = 255)
    private String fileName;
    @Column(name = "size_bytes", nullable = false)
    private long sizeBytes;
    @Column(name = "checksum_sha256", nullable = false, length = 64)
    private String checksumSha256;
    @Column(nullable = false)
    private boolean encrypted = true;
    @Column(nullable = false, length = 24)
    private String status = "COMPLETED"; // COMPLETED, VERIFIED, RESTORE_OK, FAILED
    @Column(name = "created_by", length = 180)
    private String createdBy;
    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public Long getId() { return id; }
    public String getBackupCode() { return backupCode; }
    public void setBackupCode(String v) { this.backupCode = v; }
    public String getFileName() { return fileName; }
    public void setFileName(String v) { this.fileName = v; }
    public long getSizeBytes() { return sizeBytes; }
    public void setSizeBytes(long v) { this.sizeBytes = v; }
    public String getChecksumSha256() { return checksumSha256; }
    public void setChecksumSha256(String v) { this.checksumSha256 = v; }
    public boolean isEncrypted() { return encrypted; }
    public void setEncrypted(boolean v) { this.encrypted = v; }
    public String getStatus() { return status; }
    public void setStatus(String v) { this.status = v; }
    public String getCreatedBy() { return createdBy; }
    public void setCreatedBy(String v) { this.createdBy = v; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
