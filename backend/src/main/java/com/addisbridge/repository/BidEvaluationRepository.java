package com.addisbridge.repository;
import com.addisbridge.entity.BidEvaluation;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface BidEvaluationRepository extends JpaRepository<BidEvaluation, Long> {
    List<BidEvaluation> findByBidId(Long bidId);
    Optional<BidEvaluation> findByBidIdAndEvaluatorId(Long bidId, Long evaluatorId);
}
