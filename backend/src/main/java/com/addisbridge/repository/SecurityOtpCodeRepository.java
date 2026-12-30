package com.addisbridge.repository;
import com.addisbridge.entity.SecurityOtpCode;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface SecurityOtpCodeRepository extends JpaRepository<SecurityOtpCode, Long> {
    Optional<SecurityOtpCode> findTopByUserIdAndChannelAndCodeHashAndUsedFalseOrderByIdDesc(Long userId, String channel, String codeHash);
}
