package com.addisbridge.repository;
import com.addisbridge.entity.BidDocument;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface BidDocumentRepository extends JpaRepository<BidDocument, Long> {
    List<BidDocument> findByBidId(Long bidId);
}
