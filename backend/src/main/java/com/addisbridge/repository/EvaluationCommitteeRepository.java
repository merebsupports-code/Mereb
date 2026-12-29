package com.addisbridge.repository;
import com.addisbridge.entity.EvaluationCommittee;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface EvaluationCommitteeRepository extends JpaRepository<EvaluationCommittee, Long> {
    List<EvaluationCommittee> findByTenderId(Long tenderId);
    List<EvaluationCommittee> findByEvaluatorId(Long userId);
    boolean existsByTenderIdAndEvaluatorId(Long tenderId, Long userId);
}
