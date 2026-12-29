package com.addisbridge.controller;

import com.addisbridge.entity.*;
import com.addisbridge.exception.GlobalExceptionHandler.ApiException;
import com.addisbridge.repository.*;
import com.addisbridge.security.AuthUser;
import com.addisbridge.service.PlatformService;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api")
public class JobAndEmploymentController {
    private final JobRepository jobRepo;
    private final JobCategoryRepository catRepo;
    private final JobApplicationRepository appRepo;
    private final EmployeeRepository empRepo;
    private final EmploymentContractRepository contractRepo;
    private final UserRepository userRepo;
    private final UserProfileRepository profileRepo;
    private final PlatformService platform;

    public JobAndEmploymentController(JobRepository jobRepo, JobCategoryRepository catRepo,
                                      JobApplicationRepository appRepo, EmployeeRepository empRepo,
                                      EmploymentContractRepository contractRepo, UserRepository userRepo,
                                      UserProfileRepository profileRepo, PlatformService platform) {
        this.jobRepo = jobRepo; this.catRepo = catRepo; this.appRepo = appRepo;
        this.empRepo = empRepo; this.contractRepo = contractRepo; this.userRepo = userRepo;
        this.profileRepo = profileRepo; this.platform = platform;
    }

    @GetMapping("/jobs")
    public List<Map<String, Object>> listJobs(@RequestParam(required = false) String q,
                                              @RequestParam(required = false) String region,
                                              @RequestParam(required = false) String type,
                                              @RequestParam(required = false) Boolean mine,
                                              Authentication auth) {
        List<Job> list;
        if (Boolean.TRUE.equals(mine) && auth != null) {
            AuthUser au = (AuthUser) auth.getPrincipal();
            list = au.isAny("SUPER_ADMIN", "SYSTEM_ADMIN") ? jobRepo.findAllByOrderByCreatedAtDesc() : jobRepo.findByPostedByIdOrderByCreatedAtDesc(au.id());
        } else {
            list = jobRepo.findByStatusOrderByCreatedAtDesc("OPEN");
        }
        return list.stream()
                .filter(j -> q == null || q.isBlank() || (j.getTitle() + " " + j.getOrganizationName() + " " + Objects.toString(j.getSkillsRequired(), "")).toLowerCase().contains(q.toLowerCase()))
                .filter(j -> region == null || region.isBlank() || region.equalsIgnoreCase(j.getRegion()))
                .filter(j -> type == null || type.isBlank() || type.equalsIgnoreCase(j.getEmploymentType()))
                .map(this::jobDto).toList();
    }

    @PostMapping("/jobs")
    public Map<String, Object> createJob(@RequestBody Map<String, Object> b, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        User u = userRepo.findById(au.id()).orElseThrow();
        Job j = new Job();
        j.setRefCode("JOB-" + LocalDate.now().getYear() + "-" + (1000 + new Random().nextInt(8999)));
        j.setPostedBy(u);
        j.setTitle(String.valueOf(b.get("title")));
        j.setOrganizationName(String.valueOf(b.getOrDefault("organizationName", u.getEmail())));
        j.setEmploymentType(String.valueOf(b.getOrDefault("employmentType", "FULL_TIME")));
        j.setWorkMode(String.valueOf(b.getOrDefault("workMode", "ON_SITE")));
        j.setRegion(String.valueOf(b.getOrDefault("region", "Addis Ababa")));
        j.setSalaryMinEtb(new BigDecimal(String.valueOf(b.getOrDefault("salaryMinEtb", "0"))));
        j.setSalaryMaxEtb(new BigDecimal(String.valueOf(b.getOrDefault("salaryMaxEtb", "0"))));
        j.setVacancies(Integer.parseInt(String.valueOf(b.getOrDefault("vacancies", "1"))));
        j.setSkillsRequired(String.valueOf(b.getOrDefault("skillsRequired", "")));
        j.setDescription(String.valueOf(b.get("description")));
        j.setRequirements(String.valueOf(b.getOrDefault("requirements", "")));
        j.setDeadline(LocalDate.parse(String.valueOf(b.get("deadline"))));
        if (b.get("categoryId") != null) catRepo.findById(Long.valueOf(String.valueOf(b.get("categoryId")))).ifPresent(j::setCategory);
        j = jobRepo.save(j);
        platform.audit(au.email(), au.role(), "JOB_CREATED", "JOB", j.getId(), j.getTitle());
        return jobDto(j);
    }

    @PutMapping("/jobs/{id}")
    public Map<String, Object> updateJob(@PathVariable Long id, @RequestBody Map<String, Object> b, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        Job j = jobRepo.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job not found"));
        if (!au.isAny("SUPER_ADMIN", "SYSTEM_ADMIN") && !j.getPostedBy().getId().equals(au.id())) throw new ApiException(HttpStatus.FORBIDDEN, "Not your job.");
        if (b.containsKey("title")) j.setTitle(String.valueOf(b.get("title")));
        if (b.containsKey("organizationName")) j.setOrganizationName(String.valueOf(b.get("organizationName")));
        if (b.containsKey("employmentType")) j.setEmploymentType(String.valueOf(b.get("employmentType")));
        if (b.containsKey("workMode")) j.setWorkMode(String.valueOf(b.get("workMode")));
        if (b.containsKey("region")) j.setRegion(String.valueOf(b.get("region")));
        if (b.containsKey("vacancies") && b.get("vacancies") != null && !String.valueOf(b.get("vacancies")).isBlank())
            j.setVacancies(Integer.parseInt(String.valueOf(b.get("vacancies"))));
        if (b.containsKey("skillsRequired")) j.setSkillsRequired(String.valueOf(b.get("skillsRequired")));
        if (b.containsKey("requirements")) j.setRequirements(String.valueOf(b.get("requirements")));
        if (b.containsKey("status")) j.setStatus(String.valueOf(b.get("status")));
        if (b.containsKey("deadline") && !String.valueOf(b.get("deadline")).isBlank()) j.setDeadline(LocalDate.parse(String.valueOf(b.get("deadline"))));
        if (b.containsKey("description")) j.setDescription(String.valueOf(b.get("description")));
        if (b.containsKey("salaryMinEtb") && !String.valueOf(b.get("salaryMinEtb")).isBlank()) j.setSalaryMinEtb(new BigDecimal(String.valueOf(b.get("salaryMinEtb"))));
        if (b.containsKey("salaryMaxEtb") && !String.valueOf(b.get("salaryMaxEtb")).isBlank()) j.setSalaryMaxEtb(new BigDecimal(String.valueOf(b.get("salaryMaxEtb"))));
        if (b.get("categoryId") != null && !String.valueOf(b.get("categoryId")).isBlank())
            catRepo.findById(Long.valueOf(String.valueOf(b.get("categoryId")))).ifPresent(j::setCategory);
        jobRepo.save(j);
        platform.audit(au.email(), au.role(), "JOB_UPDATED", "JOB", id, j.getStatus());
        return jobDto(j);
    }

    @DeleteMapping("/jobs/{id}")
    public Map<String, Object> deleteJob(@PathVariable Long id, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        Job j = jobRepo.findById(id).orElseThrow();
        if (!au.isAny("SUPER_ADMIN", "SYSTEM_ADMIN") && !j.getPostedBy().getId().equals(au.id())) throw new ApiException(HttpStatus.FORBIDDEN, "Not your job.");
        jobRepo.delete(j);
        platform.audit(au.email(), au.role(), "JOB_DELETED", "JOB", id, j.getTitle());
        return Map.of("deleted", true);
    }

    @PostMapping(value = "/applications", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, Object> apply(@RequestParam Long jobId, @RequestParam String coverLetter,
                                     @RequestParam(defaultValue = "0") BigDecimal expectedSalaryEtb,
                                     @RequestParam(required = false) MultipartFile cv, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        if (!au.isAny("JOB_SEEKER")) throw new ApiException(HttpStatus.FORBIDDEN, "Only Job Seekers can apply.");
        if (appRepo.existsByJobIdAndApplicantId(jobId, au.id())) throw new ApiException(HttpStatus.CONFLICT, "Already applied to this job.");
        Job j = jobRepo.findById(jobId).orElseThrow();
        User u = userRepo.findById(au.id()).orElseThrow();
        JobApplication a = new JobApplication();
        a.setJob(j); a.setApplicant(u); a.setCoverLetter(coverLetter); a.setExpectedSalaryEtb(expectedSalaryEtb);
        if (cv != null && !cv.isEmpty()) {
            PlatformService.SavedFile sf = platform.storeFile(cv);
            a.setCvOriginalName(sf.originalName()); a.setCvStoredName(sf.storedName());
        }
        a = appRepo.save(a);
        platform.notifyUser(j.getPostedBy().getId(), "New Application", u.getEmail() + " applied for " + j.getTitle());
        platform.audit(au.email(), au.role(), "APPLICATION_SUBMITTED", "APPLICATION", a.getId(), j.getRefCode());
        return appDto(a);
    }

    @GetMapping("/applications")
    public List<Map<String, Object>> applications(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        List<JobApplication> list = au.isAny("JOB_SEEKER") ? appRepo.findByApplicantIdOrderByAppliedAtDesc(au.id())
                : au.isAny("SUPER_ADMIN", "SYSTEM_ADMIN") ? appRepo.findAllByOrderByAppliedAtDesc()
                : appRepo.findByJobPostedByIdOrderByAppliedAtDesc(au.id());
        return list.stream().map(this::appDto).toList();
    }

    @PatchMapping("/applications/{id}")
    public Map<String, Object> updateApp(@PathVariable Long id, @RequestBody Map<String, String> b, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        JobApplication a = appRepo.findById(id).orElseThrow();
        if (au.isAny("JOB_SEEKER") && a.getApplicant().getId().equals(au.id()) && "WITHDRAWN".equals(b.get("status"))) {
            a.setStatus("WITHDRAWN"); appRepo.save(a); return appDto(a);
        }
        if (!au.isAny("EMPLOYER", "RECRUITMENT_AGENCY", "GOVERNMENT_INSTITUTION", "SUPER_ADMIN", "SYSTEM_ADMIN"))
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized.");
        if (b.containsKey("status")) a.setStatus(b.get("status"));
        if (b.containsKey("interviewAt")) a.setInterviewAt(b.get("interviewAt"));
        if (b.containsKey("interviewNotes")) a.setInterviewNotes(b.get("interviewNotes"));
        appRepo.save(a);
        platform.notifyUser(a.getApplicant().getId(), "Application Status Update", a.getJob().getTitle() + " is now " + a.getStatus());
        platform.audit(au.email(), au.role(), "APPLICATION_UPDATED", "APPLICATION", id, a.getStatus());
        return appDto(a);
    }

    @GetMapping("/applications/{id}/cv")
    public ResponseEntity<Resource> downloadCv(@PathVariable Long id) {
        JobApplication a = appRepo.findById(id).orElseThrow();
        if (a.getCvStoredName() == null) throw new ApiException(HttpStatus.NOT_FOUND, "No CV uploaded.");
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + a.getCvOriginalName() + "\"")
                .body(new FileSystemResource(platform.resolveFile(a.getCvStoredName())));
    }

    @GetMapping("/employees")
    public List<Map<String, Object>> employees(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        List<Employee> list = au.isAny("SUPER_ADMIN", "SYSTEM_ADMIN") ? empRepo.findAll()
                : au.isAny("JOB_SEEKER") ? empRepo.findByUserIdOrderByIdDesc(au.id())
                : empRepo.findByEmployerIdOrderByIdDesc(au.id());
        return list.stream().map(e -> Map.<String, Object>of(
                "id", e.getId(), "employeeCode", e.getEmployeeCode(), "email", e.getUser().getEmail(),
                "fullName", profileRepo.findByUserId(e.getUser().getId()).map(UserProfile::getFullName).orElse(e.getUser().getEmail()),
                "department", e.getDepartment(), "positionTitle", e.getPositionTitle(),
                "hireDate", e.getHireDate().toString(), "status", e.getEmploymentStatus()
        )).toList();
    }

    @GetMapping("/contracts")
    public List<Map<String, Object>> contracts(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        List<EmploymentContract> list = au.isAny("SUPER_ADMIN", "SYSTEM_ADMIN") ? contractRepo.findAllByOrderByIdDesc()
                : au.isAny("JOB_SEEKER") ? contractRepo.findByEmployeeUserIdOrderByIdDesc(au.id())
                : contractRepo.findByEmployeeEmployerIdOrderByIdDesc(au.id());
        return list.stream().map(c -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", c.getId());
            m.put("contractCode", c.getContractCode());
            m.put("employeeName", profileRepo.findByUserId(c.getEmployee().getUser().getId()).map(UserProfile::getFullName).orElse(c.getEmployee().getUser().getEmail()));
            m.put("department", c.getEmployee().getDepartment());
            m.put("positionTitle", c.getEmployee().getPositionTitle());
            m.put("monthlySalaryEtb", c.getMonthlySalaryEtb());
            m.put("allowanceEtb", c.getAllowanceEtb());
            m.put("startDate", c.getStartDate().toString());
            m.put("endDate", Objects.toString(c.getEndDate(), ""));
            m.put("employeeSigned", c.isEmployeeSigned());
            m.put("status", c.getStatus());
            return m;
        }).toList();
    }

    @PostMapping("/contracts")
    public Map<String, Object> hireAndCreateContract(@RequestBody Map<String, Object> b, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        if (!au.isAny("EMPLOYER", "RECRUITMENT_AGENCY", "GOVERNMENT_INSTITUTION", "SUPER_ADMIN", "SYSTEM_ADMIN"))
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized.");
        User employer = userRepo.findById(au.id()).orElseThrow();
        User employeeUser = userRepo.findByEmailIgnoreCase(String.valueOf(b.get("employeeEmail")))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Employee user email not found."));
        Employee emp = new Employee();
        emp.setEmployeeCode("EMP-" + LocalDate.now().getYear() + "-" + (1000 + new Random().nextInt(8999)));
        emp.setUser(employeeUser); emp.setEmployer(employer);
        emp.setDepartment(String.valueOf(b.getOrDefault("department", "Operations")));
        emp.setPositionTitle(String.valueOf(b.get("positionTitle")));
        emp.setHireDate(LocalDate.parse(String.valueOf(b.getOrDefault("startDate", LocalDate.now().toString()))));
        emp = empRepo.save(emp);

        EmploymentContract ec = new EmploymentContract();
        ec.setContractCode("CNT-" + LocalDate.now().getYear() + "-" + (1000 + new Random().nextInt(8999)));
        ec.setEmployee(emp); ec.setMonthlySalaryEtb(new BigDecimal(String.valueOf(b.get("monthlySalaryEtb"))));
        ec.setAllowanceEtb(new BigDecimal(String.valueOf(b.getOrDefault("allowanceEtb", "0"))));
        ec.setStartDate(emp.getHireDate()); ec.setTerms(String.valueOf(b.getOrDefault("terms", "Standard Ethiopian Labor Proclamation No. 1156/2019 terms.")));
        ec.setStatus("PENDING_SIGNATURE"); ec = contractRepo.save(ec);

        platform.notifyUser(employeeUser.getId(), "Employment Contract Issued", "Contract " + ec.getContractCode() + " awaits your electronic signature.");
        platform.audit(au.email(), au.role(), "CONTRACT_CREATED", "CONTRACT", ec.getId(), ec.getContractCode());
        return Map.of("id", ec.getId(), "contractCode", ec.getContractCode());
    }

    @PostMapping("/contracts/{id}/sign")
    public Map<String, Object> signContract(@PathVariable Long id, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        EmploymentContract ec = contractRepo.findById(id).orElseThrow();
        if (!ec.getEmployee().getUser().getId().equals(au.id())) throw new ApiException(HttpStatus.FORBIDDEN, "Not your contract.");
        ec.setEmployeeSigned(true); ec.setStatus("ACTIVE"); contractRepo.save(ec);
        platform.audit(au.email(), au.role(), "CONTRACT_SIGNED", "CONTRACT", id, ec.getContractCode());
        return Map.of("status", "ACTIVE");
    }

    @PatchMapping("/contracts/{id}/status")
    public Map<String, Object> contractStatus(@PathVariable Long id, @RequestBody Map<String, String> b, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        EmploymentContract ec = contractRepo.findById(id).orElseThrow();
        ec.setStatus(b.getOrDefault("status", "RENEWED"));
        if (b.containsKey("endDate") && !b.get("endDate").isBlank()) ec.setEndDate(LocalDate.parse(b.get("endDate")));
        contractRepo.save(ec);
        if ("TERMINATED".equals(ec.getStatus())) { ec.getEmployee().setEmploymentStatus("TERMINATED"); empRepo.save(ec.getEmployee()); }
        platform.audit(au.email(), au.role(), "CONTRACT_" + ec.getStatus(), "CONTRACT", id, ec.getContractCode());
        return Map.of("status", ec.getStatus());
    }

    private Map<String, Object> jobDto(Job j) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", j.getId()); m.put("refCode", j.getRefCode()); m.put("title", j.getTitle());
        m.put("organizationName", j.getOrganizationName()); m.put("category", j.getCategory() != null ? j.getCategory().getName() : "General");
        m.put("employmentType", j.getEmploymentType()); m.put("workMode", j.getWorkMode()); m.put("region", j.getRegion());
        m.put("salaryMinEtb", j.getSalaryMinEtb()); m.put("salaryMaxEtb", j.getSalaryMaxEtb()); m.put("vacancies", j.getVacancies());
        m.put("skillsRequired", Objects.toString(j.getSkillsRequired(), "")); m.put("description", j.getDescription());
        m.put("requirements", Objects.toString(j.getRequirements(), ""));
        m.put("deadline", j.getDeadline().toString()); m.put("status", j.getStatus());
        m.put("applicationsCount", appRepo.countByJobId(j.getId()));
        return m;
    }

    private Map<String, Object> appDto(JobApplication a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", a.getId()); m.put("jobId", a.getJob().getId()); m.put("jobTitle", a.getJob().getTitle());
        m.put("organizationName", a.getJob().getOrganizationName());
        m.put("applicantEmail", a.getApplicant().getEmail());
        UserProfile ap = profileRepo.findByUserId(a.getApplicant().getId()).orElse(null);
        m.put("applicantName", ap != null ? ap.getFullName() : a.getApplicant().getEmail());
        m.put("applicantInitials", ap != null ? Objects.toString(ap.getAvatarInitials(), "JS") : "JS");
        m.put("applicantPhotoUrl", (ap != null && ap.getPhotoStoredName() != null && !ap.getPhotoStoredName().isBlank())
                ? "/api/users/" + a.getApplicant().getId() + "/photo?v=" + ap.getPhotoStoredName() : "");
        m.put("expectedSalaryEtb", a.getExpectedSalaryEtb()); m.put("coverLetter", Objects.toString(a.getCoverLetter(), ""));
        m.put("hasCv", a.getCvStoredName() != null); m.put("interviewAt", Objects.toString(a.getInterviewAt(), ""));
        m.put("interviewNotes", Objects.toString(a.getInterviewNotes(), "")); m.put("status", a.getStatus());
        m.put("appliedAt", a.getAppliedAt().toString());
        return m;
    }
}
