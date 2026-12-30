package com.addisbridge.repository;
import com.addisbridge.entity.SecurityPrivacyRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface SecurityPrivacyRequestRepository extends JpaRepository<SecurityPrivacyRequest, Long> {
    List<SecurityPrivacyRequest> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<SecurityPrivacyRequest> findAllByOrderByCreatedAtDesc();
}
