package com.addisbridge.repository;
import com.addisbridge.entity.EvaluationCriterion;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface EvaluationCriterionRepository extends JpaRepository<EvaluationCriterion, Long> {
    List<EvaluationCriterion> findByTenderId(Long tenderId);
}
