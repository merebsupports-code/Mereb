package com.addisbridge.repository;
import com.addisbridge.entity.JobSeeker;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface JobSeekerRepository extends JpaRepository<JobSeeker, Long> {
    Optional<JobSeeker> findByUserId(Long userId);
}
