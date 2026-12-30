package com.addisbridge.repository;

import com.addisbridge.entity.StorageActivityLog;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface StorageActivityLogRepository extends JpaRepository<StorageActivityLog, Long> {
    List<StorageActivityLog> findTop100ByOrderByCreatedAtDesc();
    List<StorageActivityLog> findTop100ByActorUserIdOrderByCreatedAtDesc(Long actorUserId);
    List<StorageActivityLog> findTop40ByStoredFileIdOrderByCreatedAtDesc(Long storedFileId);
}
