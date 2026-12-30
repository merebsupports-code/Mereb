package com.addisbridge.repository;
import com.addisbridge.entity.AuthSession;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface AuthSessionRepository extends JpaRepository<AuthSession, String> {
    List<AuthSession> findByUserIdAndRevokedFalseOrderByCreatedAtDesc(Long userId);
    List<AuthSession> findByUserId(Long userId);
    List<AuthSession> findByRevokedFalseOrderByCreatedAtDesc();
}
