package com.addisbridge.repository;
import com.addisbridge.entity.UserPrivacyPref;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface UserPrivacyPrefRepository extends JpaRepository<UserPrivacyPref, Long> {
    Optional<UserPrivacyPref> findByUserId(Long userId);
}
