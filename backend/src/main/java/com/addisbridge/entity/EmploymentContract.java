package com.addisbridge.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity @Table(name = "employment_contracts")
public class EmploymentContract {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "contract_code", nullable = false, unique = true)
    private String contractCode;
    @ManyToOne @JoinColumn(name = "employee_id", nullable = false)
    private Employee employee;
    @Column(name = "monthly_salary_etb", nullable = false, precision = 15, scale = 2)
    private BigDecimal monthlySalaryEtb;
    @Column(name = "allowance_etb", nullable = false, precision = 15, scale = 2)
    private BigDecimal allowanceEtb = BigDecimal.ZERO;
    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;
    @Column(name = "end_date")
    private LocalDate endDate;
    @Column(columnDefinition = "TEXT")
    private String terms;
    @Column(name = "employee_signed", nullable = false)
    private boolean employeeSigned = false;
    @Column(nullable = false)
    private String status = "PENDING_SIGNATURE";
    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public Long getId() { return id; }
    public String getContractCode() { return contractCode; }
    public void setContractCode(String v) { this.contractCode = v; }
    public Employee getEmployee() { return employee; }
    public void setEmployee(Employee v) { this.employee = v; }
    public BigDecimal getMonthlySalaryEtb() { return monthlySalaryEtb; }
    public void setMonthlySalaryEtb(BigDecimal v) { this.monthlySalaryEtb = v; }
    public BigDecimal getAllowanceEtb() { return allowanceEtb; }
    public void setAllowanceEtb(BigDecimal v) { this.allowanceEtb = v; }
    public LocalDate getStartDate() { return startDate; }
    public void setStartDate(LocalDate v) { this.startDate = v; }
    public LocalDate getEndDate() { return endDate; }
    public void setEndDate(LocalDate v) { this.endDate = v; }
    public String getTerms() { return terms; }
    public void setTerms(String v) { this.terms = v; }
    public boolean isEmployeeSigned() { return employeeSigned; }
    public void setEmployeeSigned(boolean v) { this.employeeSigned = v; }
    public String getStatus() { return status; }
    public void setStatus(String v) { this.status = v; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
