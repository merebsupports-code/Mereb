package com.addisbridge.repository;
import com.addisbridge.entity.Bid;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface BidRepository extends JpaRepository<Bid, Long> {
    List<Bid> findByTenderIdOrderBySubmittedAtAsc(Long tenderId);
    List<Bid> findByBidderIdOrderBySubmittedAtDesc(Long bidderUserId);
    Optional<Bid> findByTenderIdAndBidderId(Long tenderId, Long bidderUserId);
    long countByTenderIdAndStatusNot(Long tenderId, String status);
}
