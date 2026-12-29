package com.addisbridge.entity;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity @Table(name = "employees")
public class Employee {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "employee_code", nullable = false, unique = true)
    private String employeeCode;
    @ManyToOne @JoinColumn(name = "user_id", nullable = false)
    private User user;
    @ManyToOne @JoinColumn(name = "employer_user_id", nullable = false)
    private User employer;
    @Column(nullable = false)
    private String department;
    @Column(name = "position_title", nullable = false)
    private String positionTitle;
    @Column(name = "hire_date", nullable = false)
    private LocalDate hireDate;
    @Column(name = "employment_status", nullable = false)
    private String employmentStatus = "ACTIVE";

    public Long getId() { return id; }
    public String getEmployeeCode() { return employeeCode; }
    public void setEmployeeCode(String v) { this.employeeCode = v; }
    public User getUser() { return user; }
    public void setUser(User v) { this.user = v; }
    public User getEmployer() { return employer; }
    public void setEmployer(User v) { this.employer = v; }
    public String getDepartment() { return department; }
    public void setDepartment(String v) { this.department = v; }
    public String getPositionTitle() { return positionTitle; }
    public void setPositionTitle(String v) { this.positionTitle = v; }
    public LocalDate getHireDate() { return hireDate; }
    public void setHireDate(LocalDate v) { this.hireDate = v; }
    public String getEmploymentStatus() { return employmentStatus; }
    public void setEmploymentStatus(String v) { this.employmentStatus = v; }
}
