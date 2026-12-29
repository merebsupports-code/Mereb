package com.addisbridge.repository;
import com.addisbridge.entity.BidAward;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface BidAwardRepository extends JpaRepository<BidAward, Long> {
    Optional<BidAward> findByTenderId(Long tenderId);
    List<BidAward> findAllByOrderByAwardedAtDesc();
}
