package com.addisbridge.repository;
import com.addisbridge.entity.PasswordResetToken;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface PasswordResetTokenRepository extends JpaRepository<PasswordResetToken, Long> {
    Optional<PasswordResetToken> findTopByUserIdAndCodeHashAndUsedFalseOrderByIdDesc(Long userId, String codeHash);
}
