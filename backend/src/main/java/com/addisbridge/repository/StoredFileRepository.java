package com.addisbridge.repository;

import com.addisbridge.entity.StorageCategory;
import com.addisbridge.entity.StoredFile;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface StoredFileRepository extends JpaRepository<StoredFile, Long> {
    List<StoredFile> findAllByOrderByUploadedAtDesc();
    List<StoredFile> findByOwnerIdOrderByUploadedAtDesc(Long ownerId);
    List<StoredFile> findByCategoryOrderByUploadedAtDesc(StorageCategory category);
    long countByCategory(StorageCategory category);
}
