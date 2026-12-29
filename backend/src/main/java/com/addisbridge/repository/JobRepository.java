package com.addisbridge.repository;
import com.addisbridge.entity.Job;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface JobRepository extends JpaRepository<Job, Long> {
    List<Job> findByStatusOrderByCreatedAtDesc(String status);
    List<Job> findByPostedByIdOrderByCreatedAtDesc(Long userId);
    List<Job> findAllByOrderByCreatedAtDesc();
    long countByStatus(String status);
}
