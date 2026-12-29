package com.addisbridge.repository;
import com.addisbridge.entity.JobApplication;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface JobApplicationRepository extends JpaRepository<JobApplication, Long> {
    List<JobApplication> findByApplicantIdOrderByAppliedAtDesc(Long userId);
    List<JobApplication> findByJobPostedByIdOrderByAppliedAtDesc(Long employerUserId);
    List<JobApplication> findAllByOrderByAppliedAtDesc();
    boolean existsByJobIdAndApplicantId(Long jobId, Long userId);
    long countByJobId(Long jobId);
}
