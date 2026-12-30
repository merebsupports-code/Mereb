package com.addisbridge.repository;
import com.addisbridge.entity.SecurityRoleProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface SecurityRoleProfileRepository extends JpaRepository<SecurityRoleProfile, Long> {
    Optional<SecurityRoleProfile> findByCode(String code);
    List<SecurityRoleProfile> findAllByOrderByIdAsc();
}
