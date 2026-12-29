package com.addisbridge.repository;
import com.addisbridge.entity.EmploymentContract;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface EmploymentContractRepository extends JpaRepository<EmploymentContract, Long> {
    List<EmploymentContract> findByEmployeeEmployerIdOrderByIdDesc(Long employerUserId);
    List<EmploymentContract> findByEmployeeUserIdOrderByIdDesc(Long userId);
    List<EmploymentContract> findAllByOrderByIdDesc();
}
