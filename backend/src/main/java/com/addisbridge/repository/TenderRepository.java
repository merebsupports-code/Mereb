package com.addisbridge.repository;
import com.addisbridge.entity.Tender;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface TenderRepository extends JpaRepository<Tender, Long> {
    List<Tender> findAllByOrderByCreatedAtDesc();
    List<Tender> findByCreatedByIdOrderByCreatedAtDesc(Long userId);
    long countByStatus(String status);
}
