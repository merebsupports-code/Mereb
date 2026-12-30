package com.addisbridge.repository;
import com.addisbridge.entity.SecurityIncidentRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface SecurityIncidentRecordRepository extends JpaRepository<SecurityIncidentRecord, Long> {
    List<SecurityIncidentRecord> findAllByOrderByCreatedAtDesc();
    long countByStatusNot(String status);
}
