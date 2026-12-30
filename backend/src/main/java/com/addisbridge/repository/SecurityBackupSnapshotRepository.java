package com.addisbridge.repository;
import com.addisbridge.entity.SecurityBackupSnapshot;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface SecurityBackupSnapshotRepository extends JpaRepository<SecurityBackupSnapshot, Long> {
    List<SecurityBackupSnapshot> findAllByOrderByCreatedAtDesc();
}
