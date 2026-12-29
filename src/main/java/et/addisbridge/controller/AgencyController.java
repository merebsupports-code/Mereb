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
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.sql.PreparedStatement;
import java.sql.Types;
import java.util.*;

@RestController
@RequestMapping("/api/agency")
@Tag(name = "Recruitment Agency", description = "Agency client organizations, candidate talent pool, referrals, and ETB commissions")
public class AgencyController {
    private final JdbcTemplate jdbc;
    private final AuditService audit;
    private final NotificationService notifications;

    public AgencyController(JdbcTemplate jdbc, AuditService audit, NotificationService notifications) {
        this.jdbc = jdbc;
        this.audit = audit;
        this.notifications = notifications;
    }

    public record ClientBody(
            @NotBlank String clientName,
            String industry,
            String organizationType,
            String contactPerson,
            @Email String contactEmail,
            String contactPhone,
            String region,
            BigDecimal commissionRate,
            String status,
            String notes
    ) {}

    public record CandidateBody(
            @NotBlank String fullName,
            @NotBlank @Email String email,
            String phone,
            String headline,
            String skills,
            Integer experienceYears,
            BigDecimal expectedSalaryEtb,
            String region,
            String availabilityStatus,
            String notes
    ) {}

    public record ReferBody(
            @NotNull Long candidateId,
            @NotNull Long jobId,
            String coverLetter
    ) {}

    @GetMapping("/clients")
    @Operation(summary = "List agency client organizations")
    public List<Map<String, Object>> listClients() {
        AuthUser user = AuthSupport.requireRoles("RECRUITMENT_AGENCY", "ADMIN");
        if (user.hasRole("ADMIN")) return jdbc.queryForList("SELECT * FROM agency_clients ORDER BY created_at DESC");
        return jdbc.queryForList("SELECT * FROM agency_clients WHERE agency_id = ? ORDER BY created_at DESC", user.id());
    }

    @PostMapping("/clients")
    @Operation(summary = "Add a client organization")
    public Map<String, Object> createClient(@Valid @RequestBody ClientBody req, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("RECRUITMENT_AGENCY", "ADMIN");
        KeyHolder kh = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    """
                    INSERT INTO agency_clients (agency_id, client_name, industry, organization_type, contact_person,
                        contact_email, contact_phone, region, commission_rate, status, notes)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """, new String[]{"id"});
            ps.setLong(1, user.id());
            ps.setString(2, req.clientName());
            ps.setString(3, req.industry());
            ps.setString(4, req.organizationType() != null ? req.organizationType().toUpperCase() : "PRIVATE");
            ps.setString(5, req.contactPerson());
            ps.setString(6, req.contactEmail());
            ps.setString(7, req.contactPhone());
            ps.setString(8, req.region() != null ? req.region() : "Addis Ababa");
            ps.setBigDecimal(9, req.commissionRate() != null ? req.commissionRate() : BigDecimal.valueOf(10));
            ps.setString(10, req.status() != null ? req.status().toUpperCase() : "ACTIVE");
            ps.setString(11, req.notes());
            return ps;
        }, kh);
        long id = kh.getKey().longValue();
        audit.log(user, "AGENCY_CLIENT_CREATED", "AGENCY_CLIENT", id, RateLimitFilter.extractIp(httpReq), Map.of("client", req.clientName()));
        return jdbc.queryForMap("SELECT * FROM agency_clients WHERE id = ?", id);
    }

    @PutMapping("/clients/{id}")
    @Operation(summary = "Update a client organization")
    public Map<String, Object> updateClient(@PathVariable long id, @Valid @RequestBody ClientBody req) {
        AuthUser user = AuthSupport.requireRoles("RECRUITMENT_AGENCY", "ADMIN");
        long ownerId = jdbc.queryForObject("SELECT agency_id FROM agency_clients WHERE id = ?", Long.class, id);
        if (!user.hasRole("ADMIN") && ownerId != user.id()) throw ApiException.forbidden("Not your client.");
        jdbc.update(
                """
                UPDATE agency_clients SET client_name=?, industry=?, organization_type=?, contact_person=?, contact_email=?,
                    contact_phone=?, region=?, commission_rate=?, status=?, notes=?, updated_at=CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                req.clientName(), req.industry(), req.organizationType() != null ? req.organizationType().toUpperCase() : "PRIVATE",
                req.contactPerson(), req.contactEmail(), req.contactPhone(), req.region(),
                req.commissionRate() != null ? req.commissionRate() : BigDecimal.valueOf(10),
                req.status() != null ? req.status().toUpperCase() : "ACTIVE", req.notes(), id
        );
        return jdbc.queryForMap("SELECT * FROM agency_clients WHERE id = ?", id);
    }

    @DeleteMapping("/clients/{id}")
    @Operation(summary = "Delete a client organization")
    public Map<String, Object> deleteClient(@PathVariable long id) {
        AuthUser user = AuthSupport.requireRoles("RECRUITMENT_AGENCY", "ADMIN");
        long ownerId = jdbc.queryForObject("SELECT agency_id FROM agency_clients WHERE id = ?", Long.class, id);
        if (!user.hasRole("ADMIN") && ownerId != user.id()) throw ApiException.forbidden("Not your client.");
        jdbc.update("DELETE FROM agency_clients WHERE id = ?", id);
        return Map.of("deleted", true);
    }

    @GetMapping("/candidates")
    @Operation(summary = "List talent pool candidates")
    public List<Map<String, Object>> listCandidates() {
        AuthUser user = AuthSupport.requireRoles("RECRUITMENT_AGENCY", "ADMIN");
        if (user.hasRole("ADMIN")) return jdbc.queryForList("SELECT * FROM talent_pool_candidates ORDER BY created_at DESC");
        return jdbc.queryForList("SELECT * FROM talent_pool_candidates WHERE agency_id = ? ORDER BY created_at DESC", user.id());
    }

    @PostMapping("/candidates")
    @Operation(summary = "Add a candidate to the agency talent pool")
    public Map<String, Object> createCandidate(@Valid @RequestBody CandidateBody req, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("RECRUITMENT_AGENCY", "ADMIN");
        KeyHolder kh = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    """
                    INSERT INTO talent_pool_candidates (agency_id, full_name, email, phone, headline, skills,
                        experience_years, expected_salary_etb, region, availability_status, notes)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """, new String[]{"id"});
            ps.setLong(1, user.id());
            ps.setString(2, req.fullName());
            ps.setString(3, req.email());
            ps.setString(4, req.phone());
            ps.setString(5, req.headline());
            ps.setString(6, req.skills());
            ps.setInt(7, req.experienceYears() != null ? req.experienceYears() : 0);
            ps.setBigDecimal(8, req.expectedSalaryEtb());
            ps.setString(9, req.region() != null ? req.region() : "Addis Ababa");
            ps.setString(10, req.availabilityStatus() != null ? req.availabilityStatus().toUpperCase() : "AVAILABLE");
            ps.setString(11, req.notes());
            return ps;
        }, kh);
        long id = kh.getKey().longValue();
        audit.log(user, "TALENT_CANDIDATE_ADDED", "CANDIDATE", id, RateLimitFilter.extractIp(httpReq), Map.of("name", req.fullName()));
        return jdbc.queryForMap("SELECT * FROM talent_pool_candidates WHERE id = ?", id);
    }

    @PutMapping("/candidates/{id}")
    @Operation(summary = "Update a talent pool candidate")
    public Map<String, Object> updateCandidate(@PathVariable long id, @Valid @RequestBody CandidateBody req) {
        AuthUser user = AuthSupport.requireRoles("RECRUITMENT_AGENCY", "ADMIN");
        long ownerId = jdbc.queryForObject("SELECT agency_id FROM talent_pool_candidates WHERE id = ?", Long.class, id);
        if (!user.hasRole("ADMIN") && ownerId != user.id()) throw ApiException.forbidden("Not your candidate.");
        jdbc.update(
                """
                UPDATE talent_pool_candidates SET full_name=?, email=?, phone=?, headline=?, skills=?, experience_years=?,
                    expected_salary_etb=?, region=?, availability_status=?, notes=?, updated_at=CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                req.fullName(), req.email(), req.phone(), req.headline(), req.skills(),
                req.experienceYears() != null ? req.experienceYears() : 0, req.expectedSalaryEtb(),
                req.region(), req.availabilityStatus() != null ? req.availabilityStatus().toUpperCase() : "AVAILABLE",
                req.notes(), id
        );
        return jdbc.queryForMap("SELECT * FROM talent_pool_candidates WHERE id = ?", id);
    }

    @DeleteMapping("/candidates/{id}")
    @Operation(summary = "Remove a candidate from talent pool")
    public Map<String, Object> deleteCandidate(@PathVariable long id) {
        AuthUser user = AuthSupport.requireRoles("RECRUITMENT_AGENCY", "ADMIN");
        long ownerId = jdbc.queryForObject("SELECT agency_id FROM talent_pool_candidates WHERE id = ?", Long.class, id);
        if (!user.hasRole("ADMIN") && ownerId != user.id()) throw ApiException.forbidden("Not your candidate.");
        jdbc.update("DELETE FROM talent_pool_candidates WHERE id = ?", id);
        return Map.of("deleted", true);
    }

    @PostMapping("/refer")
    @Operation(summary = "Refer a talent pool candidate to a published job vacancy")
    public Map<String, Object> refer(@Valid @RequestBody ReferBody req, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("RECRUITMENT_AGENCY", "ADMIN");
        Map<String, Object> cand = jdbc.queryForMap("SELECT * FROM talent_pool_candidates WHERE id = ?", req.candidateId());
        if (!user.hasRole("ADMIN") && ((Number) cand.get("agency_id")).longValue() != user.id()) {
            throw ApiException.forbidden("Not your candidate.");
        }
        Map<String, Object> job = jdbc.queryForMap("SELECT id, employer_id, title FROM jobs WHERE id = ?", req.jobId());
        List<Long> matchedUser = jdbc.queryForList("SELECT id FROM users WHERE LOWER(email) = LOWER(?)", Long.class, cand.get("email"));

        KeyHolder kh = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    """
                    INSERT INTO job_applications (job_id, applicant_id, agency_id, talent_candidate_id,
                        candidate_name, candidate_email, candidate_phone, cover_letter, expected_salary_etb, status, match_score)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'SUBMITTED', 82)
                    """, new String[]{"id"});
            ps.setLong(1, req.jobId());
            if (!matchedUser.isEmpty()) ps.setLong(2, matchedUser.getFirst()); else ps.setNull(2, Types.BIGINT);
            ps.setLong(3, user.id());
            ps.setLong(4, req.candidateId());
            ps.setString(5, String.valueOf(cand.get("full_name")));
            ps.setString(6, String.valueOf(cand.get("email")));
            ps.setString(7, (String) cand.get("phone"));
            ps.setString(8, req.coverLetter() != null ? req.coverLetter() : "Referred by " + user.organizationName());
            ps.setBigDecimal(9, (BigDecimal) cand.get("expected_salary_etb"));
            return ps;
        }, kh);

        jdbc.update("UPDATE talent_pool_candidates SET availability_status='SUBMITTED', updated_at=CURRENT_TIMESTAMP WHERE id=?", req.candidateId());
        notifications.notifyUser(((Number) job.get("employer_id")).longValue(), "RECRUITMENT",
                "Agency Candidate Referral",
                user.organizationName() + " referred " + cand.get("full_name") + " for " + job.get("title") + ".",
                "#/employer/applicants");
        audit.log(user, "AGENCY_REFERRAL_SUBMITTED", "APPLICATION", kh.getKey().longValue(), RateLimitFilter.extractIp(httpReq),
                Map.of("jobId", req.jobId(), "candidateId", req.candidateId()));
        return Map.of("applicationId", kh.getKey().longValue(), "status", "SUBMITTED");
    }

    @GetMapping("/placements")
    @Operation(summary = "List agency placements and ETB commissions")
    public Map<String, Object> placements() {
        AuthUser user = AuthSupport.requireRoles("RECRUITMENT_AGENCY", "ADMIN");
        List<Map<String, Object>> items = user.hasRole("ADMIN")
                ? jdbc.queryForList("SELECT p.*, j.title AS job_title, c.client_name FROM agency_placements p LEFT JOIN jobs j ON j.id=p.job_id LEFT JOIN agency_clients c ON c.id=p.agency_client_id ORDER BY p.placed_at DESC")
                : jdbc.queryForList("SELECT p.*, j.title AS job_title, c.client_name FROM agency_placements p LEFT JOIN jobs j ON j.id=p.job_id LEFT JOIN agency_clients c ON c.id=p.agency_client_id WHERE p.agency_id=? ORDER BY p.placed_at DESC", user.id());
        BigDecimal totalCommission = BigDecimal.ZERO;
        BigDecimal paidCommission = BigDecimal.ZERO;
        for (Map<String, Object> item : items) {
            BigDecimal amt = (BigDecimal) item.get("commission_amount_etb");
            if (amt != null) {
                totalCommission = totalCommission.add(amt);
                if ("PAID".equals(item.get("status"))) paidCommission = paidCommission.add(amt);
            }
        }
        return Map.of("items", items, "totalCommissionEtb", totalCommission, "paidCommissionEtb", paidCommission);
    }

    @PatchMapping("/placements/{id}/status")
    @Operation(summary = "Update placement commission status")
    public Map<String, Object> updatePlacementStatus(@PathVariable long id, @RequestBody Map<String, String> body) {
        AuthUser user = AuthSupport.requireRoles("RECRUITMENT_AGENCY", "ADMIN");
        long ownerId = jdbc.queryForObject("SELECT agency_id FROM agency_placements WHERE id = ?", Long.class, id);
        if (!user.hasRole("ADMIN") && ownerId != user.id()) throw ApiException.forbidden("Not authorized.");
        String status = body.getOrDefault("status", "PAID").toUpperCase();
        jdbc.update("UPDATE agency_placements SET status=?, paid_at=CASE WHEN ?='PAID' THEN CURRENT_TIMESTAMP ELSE paid_at END WHERE id=?",
                status, status, id);
        return Map.of("id", id, "status", status);
    }
}
