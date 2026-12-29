package com.addisbridge.repository;
import com.addisbridge.entity.Supplier;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface SupplierRepository extends JpaRepository<Supplier, Long> {
    Optional<Supplier> findByUserId(Long userId);
}
