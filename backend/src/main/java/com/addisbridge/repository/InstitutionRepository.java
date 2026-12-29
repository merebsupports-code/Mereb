package com.addisbridge.repository;
import com.addisbridge.entity.Institution;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface InstitutionRepository extends JpaRepository<Institution, Long> {
    Optional<Institution> findByUserId(Long userId);
}
