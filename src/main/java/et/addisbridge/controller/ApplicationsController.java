package et.addisbridge.controller;

import et.addisbridge.exception.ApiException;
import et.addisbridge.security.AuthSupport;
import et.addisbridge.security.AuthUser;
import et.addisbridge.security.RateLimitFilter;
import et.addisbridge.service.AuditService;
import et.addisbridge.service.NotificationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.Timestamp;
import java.sql.Types;
import java.util.*;

@RestController
@RequestMapping("/api/applications")
@Tag(name = "Applications", description = "Job applications, interview scheduling, applicant pipeline, and job offers")
public class ApplicationsController {
    private final JdbcTemplate jdbc;
    private final AuditService audit;
    private final NotificationService notifications;

    public ApplicationsController(JdbcTemplate jdbc, AuditService audit, NotificationService notifications) {
        this.jdbc = jdbc;
        this.audit = audit;
        this.notifications = notifications;
    }

    public record ApplyRequest(
            @NotNull Long jobId,
            String coverLetter,
            BigDecimal expectedSalaryEtb,
            Long resumeFileId
    ) {}

    public record StatusUpdateRequest(
            @NotBlank String status,
            String interviewAt,
            String interviewLocation,
            String interviewNotes,
            String reviewerNotes,
            Integer matchScore
    ) {}

    public record OfferRequest(
            @NotBlank String positionTitle,
            String department,
            @NotNull BigDecimal monthlySalaryEtb,
            BigDecimal allowanceEtb,
            String employmentType,
            @NotBlank String startDate,
            @NotBlank String expiryDate,
            String terms
    ) {}

    @PostMapping
    @Operation(summary = "Submit a job application as a job seeker")
    public Map<String, Object> apply(@Valid @RequestBody ApplyRequest req, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("JOB_SEEKER");
        List<Map<String, Object>> jobs = jdbc.queryForList(
                "SELECT id, employer_id, title, status, skills_required FROM jobs WHERE id = ?", req.jobId());
        if (jobs.isEmpty()) throw ApiException.notFound("Job vacancy not found.");
        Map<String, Object> job = jobs.getFirst();
        if (!"PUBLISHED".equals(job.get("status"))) {
            throw ApiException.badRequest("This job vacancy is no longer accepting applications.");
        }

        Integer existing = jdbc.queryForObject(
                "SELECT COUNT(*) FROM job_applications WHERE job_id = ? AND applicant_id = ?",
                Integer.class, req.jobId(), user.id());
        if (existing != null && existing > 0) {
            throw ApiException.conflict("You have already applied to this job.");
        }

        Map<String, Object> userRow = jdbc.queryForMap("SELECT full_name, email, phone, skills FROM users WHERE id = ?", user.id());
        int matchScore = computeSkillMatch(String.valueOf(job.get("skills_required")), String.valueOf(userRow.get("skills")));

        KeyHolder kh = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    """
                    INSERT INTO job_applications
                        (job_id, applicant_id, candidate_name, candidate_email, candidate_phone,
                         cover_letter, expected_salary_etb, resume_file_id, status, match_score)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'SUBMITTED', ?)
                    """,
                    new String[]{"id"}
            );
            ps.setLong(1, req.jobId());
            ps.setLong(2, user.id());
            ps.setString(3, String.valueOf(userRow.get("full_name")));
            ps.setString(4, String.valueOf(userRow.get("email")));
            ps.setString(5, (String) userRow.get("phone"));
            ps.setString(6, req.coverLetter());
            ps.setBigDecimal(7, req.expectedSalaryEtb());
            if (req.resumeFileId() != null) ps.setLong(8, req.resumeFileId()); else ps.setNull(8, Types.BIGINT);
            ps.setInt(9, matchScore);
            return ps;
        }, kh);

        long appId = kh.getKey().longValue();
        long employerId = ((Number) job.get("employer_id")).longValue();
        notifications.notifyUser(employerId, "RECRUITMENT",
                "New Application Received",
                userRow.get("full_name") + " applied for " + job.get("title") + " (Match: " + matchScore + "%).",
                "#/employer/applicants");
        audit.log(user, "APPLICATION_SUBMITTED", "APPLICATION", appId, RateLimitFilter.extractIp(httpReq),
                Map.of("jobId", req.jobId(), "matchScore", matchScore));
        return jdbc.queryForMap("SELECT * FROM job_applications WHERE id = ?", appId);
    }

    @GetMapping("/mine")
    @Operation(summary = "List job applications submitted by the authenticated job seeker")
    public List<Map<String, Object>> mine() {
        AuthUser user = AuthSupport.requireRoles("JOB_SEEKER");
        return jdbc.queryForList(
                """
                SELECT a.*, j.title AS job_title, j.reference_code, j.organization_display,
                       j.region, j.city, j.salary_min_etb, j.salary_max_etb, j.employment_type,
                       f.original_name AS resume_name,
                       o.id AS offer_id, o.status AS offer_status, o.monthly_salary_etb AS offer_salary_etb
                FROM job_applications a
                JOIN jobs j ON j.id = a.job_id
                LEFT JOIN stored_files f ON f.id = a.resume_file_id
                LEFT JOIN job_offers o ON o.application_id = a.id
                WHERE a.applicant_id = ?
                ORDER BY a.created_at DESC
                """, user.id());
    }

    @GetMapping("/incoming")
    @Operation(summary = "List applications received for employer's or agency's jobs")
    public List<Map<String, Object>> incoming(@RequestParam(required = false) Long jobId,
                                              @RequestParam(required = false) String status) {
        AuthUser user = AuthSupport.requireRoles("EMPLOYER", "RECRUITMENT_AGENCY", "ADMIN");
        StringBuilder sql = new StringBuilder(
                """
                SELECT a.*, j.title AS job_title, j.reference_code, j.organization_display,
                       f.original_name AS resume_name,
                       o.id AS offer_id, o.status AS offer_status, o.monthly_salary_etb AS offer_salary_etb,
                       ag.organization_name AS agency_name
                FROM job_applications a
                JOIN jobs j ON j.id = a.job_id
                LEFT JOIN stored_files f ON f.id = a.resume_file_id
                LEFT JOIN job_offers o ON o.application_id = a.id
                LEFT JOIN users ag ON ag.id = a.agency_id
                WHERE 1=1
                """);
        List<Object> params = new ArrayList<>();
        if (!user.hasRole("ADMIN")) {
            sql.append(" AND (j.employer_id = ? OR a.agency_id = ?) ");
            params.add(user.id());
            params.add(user.id());
        }
        if (jobId != null) { sql.append(" AND a.job_id = ? "); params.add(jobId); }
        if (status != null && !status.isBlank()) { sql.append(" AND a.status = ? "); params.add(status.toUpperCase()); }
        sql.append(" ORDER BY a.created_at DESC");
        return jdbc.queryForList(sql.toString(), params.toArray());
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Advance or update an applicant's pipeline status")
    public Map<String, Object> updateStatus(@PathVariable long id, @Valid @RequestBody StatusUpdateRequest req,
                                            HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("EMPLOYER", "RECRUITMENT_AGENCY", "ADMIN");
        Map<String, Object> app = jdbc.queryForMap(
                """
                SELECT a.*, j.employer_id, j.title AS job_title
                FROM job_applications a JOIN jobs j ON j.id = a.job_id
                WHERE a.id = ?
                """, id);
        long ownerId = ((Number) app.get("employer_id")).longValue();
        if (!user.hasRole("ADMIN") && ownerId != user.id()) {
            throw ApiException.forbidden("You can only manage applicants for your own jobs.");
        }
        String next = req.status().toUpperCase();
        if (!Set.of("SUBMITTED", "UNDER_REVIEW", "SHORTLISTED", "INTERVIEW", "OFFERED", "HIRED", "REJECTED", "WITHDRAWN").contains(next)) {
            throw ApiException.badRequest("Invalid application status.");
        }

        Timestamp interviewTs = null;
        if (req.interviewAt() != null && !req.interviewAt().isBlank()) {
            String normalized = req.interviewAt().replace("T", " ");
            if (normalized.length() == 16) normalized += ":00";
            interviewTs = Timestamp.valueOf(normalized);
        }

        jdbc.update(
                """
                UPDATE job_applications SET status=?, interview_at=COALESCE(?, interview_at),
                    interview_location=COALESCE(?, interview_location),
                    interview_notes=COALESCE(?, interview_notes),
                    reviewer_notes=COALESCE(?, reviewer_notes),
                    match_score=COALESCE(?, match_score),
                    updated_at=CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                next, interviewTs, req.interviewLocation(), req.interviewNotes(),
                req.reviewerNotes(), req.matchScore(), id
        );

        Long applicantId = app.get("applicant_id") != null ? ((Number) app.get("applicant_id")).longValue() : null;
        if (applicantId != null) {
            notifications.notifyUser(applicantId, "RECRUITMENT",
                    "Application Update: " + next.replace('_', ' '),
                    "Your application for " + app.get("job_title") + " is now " + next.replace('_', ' ') + ".",
                    "#/seeker/applications");
        }
        audit.log(user, "APPLICATION_STATUS_UPDATED", "APPLICATION", id, RateLimitFilter.extractIp(httpReq), Map.of("status", next));
        return jdbc.queryForMap("SELECT * FROM job_applications WHERE id = ?", id);
    }

    @PostMapping("/{id}/withdraw")
    @Operation(summary = "Withdraw own job application")
    public Map<String, Object> withdraw(@PathVariable long id, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("JOB_SEEKER");
        Map<String, Object> app = jdbc.queryForMap("SELECT applicant_id, status FROM job_applications WHERE id = ?", id);
        if (app.get("applicant_id") == null || ((Number) app.get("applicant_id")).longValue() != user.id()) {
            throw ApiException.forbidden("You can only withdraw your own application.");
        }
        jdbc.update("UPDATE job_applications SET status = 'WITHDRAWN', updated_at = CURRENT_TIMESTAMP WHERE id = ?", id);
        audit.log(user, "APPLICATION_WITHDRAWN", "APPLICATION", id, RateLimitFilter.extractIp(httpReq), null);
        return Map.of("id", id, "status", "WITHDRAWN");
    }

    @PostMapping("/{id}/offer")
    @Operation(summary = "Issue a formal ETB job offer to a candidate")
    public Map<String, Object> sendOffer(@PathVariable long id, @Valid @RequestBody OfferRequest req,
                                         HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("EMPLOYER", "RECRUITMENT_AGENCY", "ADMIN");
        Map<String, Object> app = jdbc.queryForMap(
                "SELECT a.*, j.employer_id, j.title AS job_title FROM job_applications a JOIN jobs j ON j.id = a.job_id WHERE a.id = ?", id);
        long ownerId = ((Number) app.get("employer_id")).longValue();
        if (!user.hasRole("ADMIN") && ownerId != user.id()) {
            throw ApiException.forbidden("You can only send offers for your own jobs.");
        }

        Integer existingOffer = jdbc.queryForObject("SELECT COUNT(*) FROM job_offers WHERE application_id = ?", Integer.class, id);
        if (existingOffer != null && existingOffer > 0) {
            throw ApiException.conflict("An offer has already been issued for this application.");
        }

        KeyHolder kh = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    """
                    INSERT INTO job_offers (application_id, job_id, employer_id, candidate_id, candidate_name, candidate_email,
                        position_title, department, monthly_salary_etb, allowance_etb, employment_type, start_date, expiry_date, terms, status)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SENT')
                    """,
                    new String[]{"id"}
            );
            ps.setLong(1, id);
            ps.setLong(2, ((Number) app.get("job_id")).longValue());
            ps.setLong(3, ownerId);
            if (app.get("applicant_id") != null) ps.setLong(4, ((Number) app.get("applicant_id")).longValue()); else ps.setNull(4, Types.BIGINT);
            ps.setString(5, String.valueOf(app.get("candidate_name")));
            ps.setString(6, String.valueOf(app.get("candidate_email")));
            ps.setString(7, req.positionTitle());
            ps.setString(8, req.department() != null ? req.department() : "Operations");
            ps.setBigDecimal(9, req.monthlySalaryEtb());
            ps.setBigDecimal(10, req.allowanceEtb() != null ? req.allowanceEtb() : BigDecimal.ZERO);
            ps.setString(11, req.employmentType() != null ? req.employmentType().toUpperCase() : "FULL_TIME");
            ps.setDate(12, Date.valueOf(req.startDate()));
            ps.setDate(13, Date.valueOf(req.expiryDate()));
            ps.setString(14, req.terms());
            return ps;
        }, kh);

        long offerId = kh.getKey().longValue();
        jdbc.update("UPDATE job_applications SET status = 'OFFERED', updated_at = CURRENT_TIMESTAMP WHERE id = ?", id);

        Long applicantId = app.get("applicant_id") != null ? ((Number) app.get("applicant_id")).longValue() : null;
        if (applicantId != null) {
            notifications.notifyUser(applicantId, "EMPLOYMENT",
                    "Formal Job Offer Received!",
                    "You received an offer for " + req.positionTitle() + " (ETB " + req.monthlySalaryEtb() + "/month).",
                    "#/seeker/employment");
        }
        audit.log(user, "JOB_OFFER_SENT", "JOB_OFFER", offerId, RateLimitFilter.extractIp(httpReq),
                Map.of("position", req.positionTitle(), "monthlySalaryEtb", req.monthlySalaryEtb()));
        return jdbc.queryForMap("SELECT * FROM job_offers WHERE id = ?", offerId);
    }

    private int computeSkillMatch(String jobSkills, String candidateSkills) {
        if (jobSkills == null || jobSkills.isBlank() || candidateSkills == null || candidateSkills.isBlank()) {
            return 55;
        }
        Set<String> req = Arrays.stream(jobSkills.toLowerCase().split(",")).map(String::trim).filter(s -> !s.isEmpty()).collect(java.util.stream.Collectors.toSet());
        Set<String> has = Arrays.stream(candidateSkills.toLowerCase().split(",")).map(String::trim).filter(s -> !s.isEmpty()).collect(java.util.stream.Collectors.toSet());
        if (req.isEmpty()) return 60;
        long matched = req.stream().filter(r -> has.stream().anyMatch(h -> h.contains(r) || r.contains(h))).count();
        return (int) Math.min(98, Math.max(35, Math.round(matched * 100.0 / req.size())));
    }
}
