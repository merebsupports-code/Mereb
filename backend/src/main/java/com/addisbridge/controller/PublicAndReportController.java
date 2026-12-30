package com.addisbridge.controller;

import com.addisbridge.entity.*;
import com.addisbridge.repository.*;
import com.addisbridge.service.ReportService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.*;

@RestController
@RequestMapping("/api")
public class PublicAndReportController {
    private final JobRepository jobRepo;
    private final TenderRepository tenderRepo;
    private final UserRepository userRepo;
    private final BidRepository bidRepo;
    private final BidAwardRepository awardRepo;
    private final JobCategoryRepository catRepo;
    private final JobApplicationRepository appRepo;
    private final EmployeeRepository empRepo;
    private final EmploymentContractRepository contractRepo;
    private final AuditLogRepository auditRepo;
    private final UserProfileRepository profileRepo;
    private final com.addisbridge.service.PlatformService platform;
    private final com.addisbridge.service.CloudStorageService cloudStorage;
    private final ReportService reportService;

    public PublicAndReportController(JobRepository jobRepo, TenderRepository tenderRepo, UserRepository userRepo,
                                     BidRepository bidRepo, BidAwardRepository awardRepo, JobCategoryRepository catRepo,
                                     JobApplicationRepository appRepo, EmployeeRepository empRepo,
                                     EmploymentContractRepository contractRepo, AuditLogRepository auditRepo,
                                     UserProfileRepository profileRepo, com.addisbridge.service.PlatformService platform,
                                     com.addisbridge.service.CloudStorageService cloudStorage,
                                     ReportService reportService) {
        this.jobRepo = jobRepo; this.tenderRepo = tenderRepo; this.userRepo = userRepo; this.bidRepo = bidRepo;
        this.awardRepo = awardRepo; this.catRepo = catRepo; this.appRepo = appRepo; this.empRepo = empRepo;
        this.contractRepo = contractRepo; this.auditRepo = auditRepo; this.profileRepo = profileRepo;
        this.platform = platform; this.cloudStorage = cloudStorage; this.reportService = reportService;
    }

    @GetMapping("/users/{userId}/photo")
    public ResponseEntity<org.springframework.core.io.Resource> userPhoto(@PathVariable Long userId) {
        UserProfile p = profileRepo.findByUserId(userId).orElse(null);
        if (p == null) {
            return ResponseEntity.notFound().build();
        }
        if (p.getPhotoStorageFileId() != null) {
            com.addisbridge.service.CloudStorageService.DownloadedFile df = cloudStorage.downloadPublicFile(p.getPhotoStorageFileId());
            String name = Objects.toString(df.metadata().getOriginalName(), "").toLowerCase();
            MediaType mt = name.endsWith(".png") ? MediaType.IMAGE_PNG
                    : name.endsWith(".webp") ? MediaType.parseMediaType("image/webp")
                    : MediaType.IMAGE_JPEG;
            return ResponseEntity.ok()
                    .header(HttpHeaders.CACHE_CONTROL, "public, max-age=86400")
                    .header("X-Content-Type-Options", "nosniff")
                    .contentType(mt)
                    .contentLength(df.bytes().length)
                    .body(new org.springframework.core.io.ByteArrayResource(df.bytes()));
        }
        if (p.getPhotoStoredName() == null || p.getPhotoStoredName().isBlank()) {
            return ResponseEntity.notFound().build();
        }
        java.nio.file.Path path = platform.resolveFile(p.getPhotoStoredName());
        String name = path.getFileName().toString().toLowerCase();
        MediaType mt = name.endsWith(".png") ? MediaType.IMAGE_PNG
                : name.endsWith(".webp") ? MediaType.parseMediaType("image/webp")
                : MediaType.IMAGE_JPEG;
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "public, max-age=86400")
                .contentType(mt)
                .body(new org.springframework.core.io.FileSystemResource(path));
    }

    @GetMapping("/public/health")
    public Map<String, Object> health() {
        return Map.of("status", "UP", "service", "Mereb Job & E-Bidding System", "currency", "ETB");
    }

    @GetMapping("/public/stats")
    public Map<String, Object> stats() {
        BigDecimal volume = tenderRepo.findAll().stream()
                .map(Tender::getEstimatedBudgetEtb)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return Map.of(
                "openJobs", jobRepo.countByStatus("OPEN"),
                "openTenders", tenderRepo.countByStatus("PUBLISHED"),
                "totalBids", bidRepo.count(),
                "totalUsers", userRepo.count(),
                "awardedTenders", awardRepo.count(),
                "tenderVolumeEtb", volume
        );
    }

    @GetMapping("/categories")
    public List<JobCategory> categories() { return catRepo.findAll(); }

    @GetMapping("/reports/{type}/pdf")
    public ResponseEntity<byte[]> exportPdf(@PathVariable String type) {
        byte[] bytes = switch (type.toLowerCase()) {
            case "jobs" -> reportService.buildPdfTable("Job Vacancies Report", "ETB Monthly Compensation",
                    List.of("Ref", "Title", "Organization", "Region", "Type", "Salary Range (ETB)", "Deadline", "Status"),
                    jobRepo.findAllByOrderByCreatedAtDesc().stream().map(j -> List.of(
                            j.getRefCode(), j.getTitle(), j.getOrganizationName(), j.getRegion(), j.getEmploymentType(),
                            j.getSalaryMinEtb() + " - " + j.getSalaryMaxEtb(), String.valueOf(j.getDeadline()), j.getStatus()
                    )).toList());
            case "tenders" -> reportService.buildPdfTable("Electronic Tenders Report", "Estimated Budgets in ETB",
                    List.of("Ref", "Title", "Entity", "Type", "Budget (ETB)", "Deadline", "Status"),
                    tenderRepo.findAllByOrderByCreatedAtDesc().stream().map(t -> List.of(
                            t.getRefCode(), t.getTitle(), t.getEntityName(), t.getProcurementType(),
                            t.getEstimatedBudgetEtb().toPlainString(), String.valueOf(t.getDeadline()).substring(0, 10), t.getStatus()
                    )).toList());
            case "applications" -> reportService.buildPdfTable("Job Applications Report", "Recruitment Pipeline",
                    List.of("ID", "Job", "Applicant Email", "Expected ETB", "Interview", "Status"),
                    appRepo.findAllByOrderByAppliedAtDesc().stream().map(a -> List.of(
                            String.valueOf(a.getId()), a.getJob().getTitle(), a.getApplicant().getEmail(),
                            String.valueOf(a.getExpectedSalaryEtb()), Objects.toString(a.getInterviewAt(), "—"), a.getStatus()
                    )).toList());
            case "contracts" -> reportService.buildPdfTable("Employment Contracts Report", "Active & Historical Contracts (ETB)",
                    List.of("Code", "Employee", "Department", "Position", "Base ETB", "Allowance ETB", "Status"),
                    contractRepo.findAllByOrderByIdDesc().stream().map(c -> List.of(
                            c.getContractCode(), c.getEmployee().getUser().getEmail(), c.getEmployee().getDepartment(),
                            c.getEmployee().getPositionTitle(), c.getMonthlySalaryEtb().toPlainString(),
                            c.getAllowanceEtb().toPlainString(), c.getStatus()
                    )).toList());
            case "audit" -> reportService.buildPdfTable("Audit Trail Report", "SHA-256 Hash-Chained Security Log",
                    List.of("ID", "Actor", "Role", "Action", "Entity", "Hash Preview", "Time"),
                    auditRepo.findTop100ByOrderByIdDesc().stream().map(a -> List.of(
                            String.valueOf(a.getId()), a.getActorEmail(), a.getActorRole(), a.getAction(),
                            Objects.toString(a.getEntityType(), "") + "#" + Objects.toString(a.getEntityId(), ""),
                            a.getEntryHash().substring(0, 14), String.valueOf(a.getCreatedAt()).substring(0, 16)
                    )).toList());
            default -> reportService.buildPdfTable("Summary Report", "System Totals",
                    List.of("Metric", "Count"),
                    List.of(List.of("Open Jobs", String.valueOf(jobRepo.countByStatus("OPEN"))),
                            List.of("Tenders", String.valueOf(tenderRepo.count())),
                            List.of("Bids", String.valueOf(bidRepo.count())),
                            List.of("Employees", String.valueOf(empRepo.count()))));
        };
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"mereb-" + type + ".pdf\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(bytes);
    }

    @GetMapping("/reports/{type}/excel")
    public ResponseEntity<byte[]> exportExcel(@PathVariable String type) {
        byte[] bytes = switch (type.toLowerCase()) {
            case "jobs" -> reportService.buildExcel("Jobs",
                    List.of("Ref", "Title", "Organization", "Region", "Type", "Min ETB", "Max ETB", "Deadline", "Status"),
                    jobRepo.findAllByOrderByCreatedAtDesc().stream().map(j -> List.of(
                            j.getRefCode(), j.getTitle(), j.getOrganizationName(), j.getRegion(), j.getEmploymentType(),
                            j.getSalaryMinEtb().toPlainString(), j.getSalaryMaxEtb().toPlainString(), String.valueOf(j.getDeadline()), j.getStatus()
                    )).toList());
            case "tenders" -> reportService.buildExcel("Tenders",
                    List.of("Ref", "Title", "Entity", "Type", "Budget ETB", "Deadline", "Status"),
                    tenderRepo.findAllByOrderByCreatedAtDesc().stream().map(t -> List.of(
                            t.getRefCode(), t.getTitle(), t.getEntityName(), t.getProcurementType(),
                            t.getEstimatedBudgetEtb().toPlainString(), String.valueOf(t.getDeadline()).substring(0, 10), t.getStatus()
                    )).toList());
            case "contracts" -> reportService.buildExcel("Contracts",
                    List.of("Code", "Employee", "Department", "Position", "Base ETB", "Allowance ETB", "Start Date", "Status"),
                    contractRepo.findAllByOrderByIdDesc().stream().map(c -> List.of(
                            c.getContractCode(), c.getEmployee().getUser().getEmail(), c.getEmployee().getDepartment(),
                            c.getEmployee().getPositionTitle(), c.getMonthlySalaryEtb().toPlainString(),
                            c.getAllowanceEtb().toPlainString(), String.valueOf(c.getStartDate()), c.getStatus()
                    )).toList());
            case "audit" -> reportService.buildExcel("AuditLogs",
                    List.of("ID", "Actor", "Role", "Action", "Details", "Entry Hash", "Timestamp"),
                    auditRepo.findTop100ByOrderByIdDesc().stream().map(a -> List.of(
                            String.valueOf(a.getId()), a.getActorEmail(), a.getActorRole(), a.getAction(),
                            Objects.toString(a.getDetails(), ""), a.getEntryHash(), String.valueOf(a.getCreatedAt())
                    )).toList());
            default -> reportService.buildExcel("Applications",
                    List.of("ID", "Job", "Applicant", "Expected ETB", "Status", "Applied At"),
                    appRepo.findAllByOrderByAppliedAtDesc().stream().map(a -> List.of(
                            String.valueOf(a.getId()), a.getJob().getTitle(), a.getApplicant().getEmail(),
                            String.valueOf(a.getExpectedSalaryEtb()), a.getStatus(), String.valueOf(a.getAppliedAt())
                    )).toList());
        };
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"mereb-" + type + ".xls\"")
                .contentType(MediaType.parseMediaType("application/vnd.ms-excel"))
                .body(bytes);
    }

    @GetMapping("/reports/award/{tenderId}/pdf")
    public ResponseEntity<byte[]> awardPdf(@PathVariable Long tenderId, Authentication auth) {
        BidAward awd = awardRepo.findByTenderId(tenderId).orElseThrow();
        byte[] bytes = reportService.buildPdfLetter("Official Letter of Bid Acceptance — " + awd.getAwardRef(),
                awd.getAwardLetter(), awd.getAwardHash());
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + awd.getAwardRef() + ".pdf\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(bytes);
    }

    @GetMapping("/reports/contract/{contractId}/pdf")
    public ResponseEntity<byte[]> contractPdf(@PathVariable Long contractId) {
        EmploymentContract c = contractRepo.findById(contractId).orElseThrow();
        String body = "Contract Code: " + c.getContractCode() + "\n" +
                "Employee Email: " + c.getEmployee().getUser().getEmail() + "\n" +
                "Department: " + c.getEmployee().getDepartment() + "\n" +
                "Position: " + c.getEmployee().getPositionTitle() + "\n" +
                "Monthly Base Salary: ETB " + c.getMonthlySalaryEtb() + "\n" +
                "Monthly Allowance: ETB " + c.getAllowanceEtb() + "\n" +
                "Start Date: " + c.getStartDate() + "\n" +
                "End Date: " + Objects.toString(c.getEndDate(), "Open-Ended") + "\n" +
                "Status: " + c.getStatus() + " (Employee Signed: " + (c.isEmployeeSigned() ? "YES" : "NO") + ")\n\n" +
                "Terms:\n" + Objects.toString(c.getTerms(), "Standard Ethiopian Labor Proclamation terms.");
        byte[] bytes = reportService.buildPdfLetter("Employment Contract — " + c.getContractCode(), body, null);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + c.getContractCode() + ".pdf\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(bytes);
    }
}
