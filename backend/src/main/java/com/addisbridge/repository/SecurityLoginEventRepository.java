package com.addisbridge.repository;
import com.addisbridge.entity.SecurityLoginEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface SecurityLoginEventRepository extends JpaRepository<SecurityLoginEvent, Long> {
    List<SecurityLoginEvent> findTop50ByUserIdOrderByCreatedAtDesc(Long userId);
    List<SecurityLoginEvent> findTop100ByOrderByCreatedAtDesc();
}
