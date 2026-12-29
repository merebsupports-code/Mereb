package com.addisbridge.repository;
import com.addisbridge.entity.AuditLog;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {
    Optional<AuditLog> findTopByOrderByIdDesc();
    List<AuditLog> findTop100ByOrderByIdDesc();
    List<AuditLog> findAllByOrderByIdAsc();
}
