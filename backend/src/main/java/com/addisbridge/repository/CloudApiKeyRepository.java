package com.addisbridge.repository;

import com.addisbridge.entity.CloudApiKey;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface CloudApiKeyRepository extends JpaRepository<CloudApiKey, Long> {
    Optional<CloudApiKey> findByKeyHashAndActiveTrue(String keyHash);
    List<CloudApiKey> findAllByOrderByCreatedAtDesc();
}
