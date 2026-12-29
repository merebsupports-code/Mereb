package et.addisbridge.controller;

import et.addisbridge.exception.ApiException;
import et.addisbridge.security.AuthSupport;
import et.addisbridge.security.AuthUser;
import et.addisbridge.security.RateLimitFilter;
import et.addisbridge.service.AuditService;
import et.addisbridge.util.AppUtil;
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
import java.sql.Types;
import java.util.*;

@RestController
@RequestMapping("/api/jobs")
@Tag(name = "Jobs", description = "Job vacancy posting, search, filtering, bookmarking, and CRUD")
public class JobsController {
    private final JdbcTemplate jdbc;
    private final AuditService audit;

    public JobsController(JdbcTemplate jdbc, AuditService audit) {
        this.jdbc = jdbc;
        this.audit = audit;
    }

    public record JobRequest(
            @NotBlank String title,
            String organizationDisplay,
            String organizationType,
            Long agencyClientId,
            Long categoryId,
            @NotBlank String employmentType,
            String workMode,
            String experienceLevel,
            String region,
            String city,
            BigDecimal salaryMinEtb,
            BigDecimal salaryMaxEtb,
            Integer vacancies,
            @NotBlank String description,
            String responsibilities,
            String requirements,
            String benefits,
            String skillsRequired,
            @NotNull String deadline,
            String status,
            Boolean isFeatured
    ) {}

    @GetMapping
    @Operation(summary = "Search and filter published job vacancies")
    public Map<String, Object> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String region,
            @RequestParam(required = false) String employmentType,
            @RequestParam(required = false) String workMode,
            @RequestParam(required = false) String organizationType,
            @RequestParam(required = false) String experienceLevel,
            @RequestParam(required = false) BigDecimal minSalary,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "newest") String sort,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "12") int size
    ) {
        int safePage = Math.max(1, page);
        int safeSize = Math.max(1, Math.min(50, size));
        int offset = (safePage - 1) * safeSize;

        StringBuilder where = new StringBuilder(" WHERE 1=1 ");
        List<Object> params = new ArrayList<>();

        AuthUser user = AuthSupport.currentUser();
        boolean isAdmin = user != null && user.hasRole("ADMIN");
        if (isAdmin && status != null && !status.isBlank()) {
            where.append(" AND j.status = ? ");
            params.add(status.toUpperCase());
        } else if (!isAdmin) {
            where.append(" AND j.status = 'PUBLISHED' ");
        }

        if (q != null && !q.isBlank()) {
            String like = "%" + q.trim().toLowerCase() + "%";
            where.append(" AND (LOWER(j.title) LIKE ? OR LOWER(j.organization_display) LIKE ? OR LOWER(COALESCE(j.skills_required,'')) LIKE ? OR LOWER(j.description) LIKE ?) ");
            params.add(like); params.add(like); params.add(like); params.add(like);
        }
        if (categoryId != null) { where.append(" AND j.category_id = ? "); params.add(categoryId); }
        if (region != null && !region.isBlank()) { where.append(" AND j.region = ? "); params.add(region); }
        if (employmentType != null && !employmentType.isBlank()) { where.append(" AND j.employment_type = ? "); params.add(employmentType.toUpperCase()); }
        if (workMode != null && !workMode.isBlank()) { where.append(" AND j.work_mode = ? "); params.add(workMode.toUpperCase()); }
        if (organizationType != null && !organizationType.isBlank()) { where.append(" AND j.organization_type = ? "); params.add(organizationType.toUpperCase()); }
        if (experienceLevel != null && !experienceLevel.isBlank()) { where.append(" AND j.experience_level = ? "); params.add(experienceLevel.toUpperCase()); }
        if (minSalary != null) { where.append(" AND COALESCE(j.salary_max_etb, j.salary_min_etb, 0) >= ? "); params.add(minSalary); }

        String orderBy = switch (sort) {
            case "deadline" -> " ORDER BY j.deadline ASC ";
            case "salary_desc" -> " ORDER BY COALESCE(j.salary_max_etb, j.salary_min_etb, 0) DESC ";
            case "featured" -> " ORDER BY j.is_featured DESC, j.created_at DESC ";
            default -> " ORDER BY j.is_featured DESC, j.created_at DESC ";
        };

        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM jobs j " + where, Long.class, params.toArray());

        List<Object> queryParams = new ArrayList<>(params);
        queryParams.add(safeSize);
        queryParams.add(offset);

        List<Map<String, Object>> items = jdbc.queryForList(
                """
                SELECT j.*, c.name AS category_name, u.verification_status AS org_verification_status,
                       (SELECT COUNT(*) FROM job_applications a WHERE a.job_id = j.id) AS applications_count
                FROM jobs j
                LEFT JOIN categories c ON c.id = j.category_id
                LEFT JOIN users u ON u.id = j.employer_id
                """ + where + orderBy + " LIMIT ? OFFSET ?",
                queryParams.toArray()
        );

        if (user != null) {
            Set<Long> saved = new HashSet<>(jdbc.queryForList(
                    "SELECT item_id FROM saved_items WHERE user_id = ? AND item_type = 'JOB'", Long.class, user.id()));
            for (Map<String, Object> item : items) {
                item.put("is_saved", saved.contains(((Number) item.get("id")).longValue()));
            }
        }
        return AppUtil.pagedResponse(items, total == null ? 0 : total, safePage, safeSize);
    }

    @GetMapping("/mine")
    @Operation(summary = "List jobs created by the authenticated employer or agency")
    public List<Map<String, Object>> mine() {
        AuthUser user = AuthSupport.requireRoles("EMPLOYER", "RECRUITMENT_AGENCY", "ADMIN");
        if (user.hasRole("ADMIN")) {
            return jdbc.queryForList(
                    """
                    SELECT j.*, c.name AS category_name,
                           (SELECT COUNT(*) FROM job_applications a WHERE a.job_id = j.id) AS applications_count
                    FROM jobs j LEFT JOIN categories c ON c.id = j.category_id
                    ORDER BY j.created_at DESC
                    """);
        }
        return jdbc.queryForList(
                """
                SELECT j.*, c.name AS category_name,
                       (SELECT COUNT(*) FROM job_applications a WHERE a.job_id = j.id) AS applications_count,
                       (SELECT COUNT(*) FROM job_applications a WHERE a.job_id = j.id AND a.status = 'SHORTLISTED') AS shortlisted_count
                FROM jobs j LEFT JOIN categories c ON c.id = j.category_id
                WHERE j.employer_id = ?
                ORDER BY j.created_at DESC
                """, user.id());
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get single job vacancy details")
    public Map<String, Object> detail(@PathVariable long id) {
        List<Map<String, Object>> rows = jdbc.queryForList(
                """
                SELECT j.*, c.name AS category_name, u.verification_status AS org_verification_status,
                       u.website AS org_website, u.bio AS org_bio,
                       (SELECT COUNT(*) FROM job_applications a WHERE a.job_id = j.id) AS applications_count
                FROM jobs j
                LEFT JOIN categories c ON c.id = j.category_id
                LEFT JOIN users u ON u.id = j.employer_id
                WHERE j.id = ?
                """, id);
        if (rows.isEmpty()) throw ApiException.notFound("Job vacancy not found.");
        Map<String, Object> job = new LinkedHashMap<>(rows.getFirst());

        jdbc.update("UPDATE jobs SET views_count = views_count + 1 WHERE id = ?", id);

        AuthUser user = AuthSupport.currentUser();
        if (user != null) {
            Integer saved = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM saved_items WHERE user_id = ? AND item_type = 'JOB' AND item_id = ?",
                    Integer.class, user.id(), id);
            Integer applied = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM job_applications WHERE job_id = ? AND applicant_id = ?",
                    Integer.class, id, user.id());
            job.put("is_saved", saved != null && saved > 0);
            job.put("has_applied", applied != null && applied > 0);
        }
        return job;
    }

    @PostMapping
    @Operation(summary = "Create a new job vacancy")
    public Map<String, Object> create(@Valid @RequestBody JobRequest req, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("EMPLOYER", "RECRUITMENT_AGENCY", "ADMIN");
        String code = AppUtil.generateCode("JOB");
        String orgDisplay = req.organizationDisplay() != null && !req.organizationDisplay().isBlank()
                ? req.organizationDisplay().trim()
                : (user.organizationName() != null ? user.organizationName() : user.fullName());
        String orgType = req.organizationType() != null && !req.organizationType().isBlank()
                ? req.organizationType().toUpperCase()
                : (user.organizationType() != null ? user.organizationType() : "PRIVATE");
        String status = req.status() != null && !req.status().isBlank() ? req.status().toUpperCase() : "PUBLISHED";

        KeyHolder kh = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    """
                    INSERT INTO jobs (reference_code, employer_id, agency_client_id, category_id, title,
                        organization_display, organization_type, employment_type, work_mode, experience_level,
                        region, city, salary_min_etb, salary_max_etb, currency, vacancies, description,
                        responsibilities, requirements, benefits, skills_required, deadline, status, is_featured)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ETB', ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    new String[]{"id"}
            );
            ps.setString(1, code);
            ps.setLong(2, user.id());
            if (req.agencyClientId() != null) ps.setLong(3, req.agencyClientId()); else ps.setNull(3, Types.BIGINT);
            if (req.categoryId() != null) ps.setLong(4, req.categoryId()); else ps.setNull(4, Types.BIGINT);
            ps.setString(5, req.title().trim());
            ps.setString(6, orgDisplay);
            ps.setString(7, orgType);
            ps.setString(8, req.employmentType().toUpperCase());
            ps.setString(9, req.workMode() != null ? req.workMode().toUpperCase() : "ON_SITE");
            ps.setString(10, req.experienceLevel() != null ? req.experienceLevel().toUpperCase() : "MID");
            ps.setString(11, req.region() != null && !req.region().isBlank() ? req.region() : "Addis Ababa");
            ps.setString(12, req.city() != null && !req.city().isBlank() ? req.city() : "Addis Ababa");
            ps.setBigDecimal(13, req.salaryMinEtb());
            ps.setBigDecimal(14, req.salaryMaxEtb());
            ps.setInt(15, AppUtil.safeInt(req.vacancies(), 1, 1, 500));
            ps.setString(16, req.description());
            ps.setString(17, req.responsibilities());
            ps.setString(18, req.requirements());
            ps.setString(19, req.benefits());
            ps.setString(20, req.skillsRequired());
            ps.setDate(21, Date.valueOf(req.deadline()));
            ps.setString(22, status);
            ps.setBoolean(23, user.hasRole("ADMIN") && Boolean.TRUE.equals(req.isFeatured()));
            return ps;
        }, kh);

        long id = kh.getKey().longValue();
        audit.log(user, "JOB_CREATED", "JOB", id, RateLimitFilter.extractIp(httpReq), Map.of("title", req.title(), "code", code));
        return detail(id);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update an existing job vacancy")
    public Map<String, Object> update(@PathVariable long id, @Valid @RequestBody JobRequest req, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("EMPLOYER", "RECRUITMENT_AGENCY", "ADMIN");
        Map<String, Object> existing = jdbc.queryForMap("SELECT employer_id, organization_display, organization_type, status, is_featured FROM jobs WHERE id = ?", id);
        long ownerId = ((Number) existing.get("employer_id")).longValue();
        if (!user.hasRole("ADMIN") && ownerId != user.id()) {
            throw ApiException.forbidden("You can only modify your own job postings.");
        }

        jdbc.update(
                """
                UPDATE jobs SET category_id=?, agency_client_id=?, title=?, organization_display=?, organization_type=?,
                    employment_type=?, work_mode=?, experience_level=?, region=?, city=?, salary_min_etb=?, salary_max_etb=?,
                    vacancies=?, description=?, responsibilities=?, requirements=?, benefits=?, skills_required=?,
                    deadline=?, status=?, is_featured=?, updated_at=CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                req.categoryId(), req.agencyClientId(), req.title().trim(),
                req.organizationDisplay() != null && !req.organizationDisplay().isBlank() ? req.organizationDisplay() : existing.get("organization_display"),
                req.organizationType() != null && !req.organizationType().isBlank() ? req.organizationType().toUpperCase() : existing.get("organization_type"),
                req.employmentType().toUpperCase(),
                req.workMode() != null ? req.workMode().toUpperCase() : "ON_SITE",
                req.experienceLevel() != null ? req.experienceLevel().toUpperCase() : "MID",
                req.region() != null ? req.region() : "Addis Ababa",
                req.city() != null ? req.city() : "Addis Ababa",
                req.salaryMinEtb(), req.salaryMaxEtb(),
                AppUtil.safeInt(req.vacancies(), 1, 1, 500),
                req.description(), req.responsibilities(), req.requirements(), req.benefits(), req.skillsRequired(),
                Date.valueOf(req.deadline()),
                req.status() != null && !req.status().isBlank() ? req.status().toUpperCase() : existing.get("status"),
                user.hasRole("ADMIN") ? Boolean.TRUE.equals(req.isFeatured()) : existing.get("is_featured"),
                id
        );
        audit.log(user, "JOB_UPDATED", "JOB", id, RateLimitFilter.extractIp(httpReq), Map.of("title", req.title()));
        return detail(id);
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Change job posting status (PUBLISHED, PAUSED, CLOSED, DRAFT)")
    public Map<String, Object> updateStatus(@PathVariable long id, @RequestBody Map<String, String> body, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("EMPLOYER", "RECRUITMENT_AGENCY", "ADMIN");
        long ownerId = jdbc.queryForObject("SELECT employer_id FROM jobs WHERE id = ?", Long.class, id);
        if (!user.hasRole("ADMIN") && ownerId != user.id()) {
            throw ApiException.forbidden("You can only change status of your own job postings.");
        }
        String status = body.getOrDefault("status", "CLOSED").toUpperCase();
        if (!Set.of("DRAFT", "PUBLISHED", "PAUSED", "CLOSED").contains(status)) {
            throw ApiException.badRequest("Invalid job status.");
        }
        jdbc.update("UPDATE jobs SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", status, id);
        audit.log(user, "JOB_STATUS_CHANGED", "JOB", id, RateLimitFilter.extractIp(httpReq), Map.of("status", status));
        return Map.of("id", id, "status", status);
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete a job posting")
    public Map<String, Object> delete(@PathVariable long id, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("EMPLOYER", "RECRUITMENT_AGENCY", "ADMIN");
        List<Long> owners = jdbc.queryForList("SELECT employer_id FROM jobs WHERE id = ?", Long.class, id);
        if (owners.isEmpty()) throw ApiException.notFound("Job not found.");
        if (!user.hasRole("ADMIN") && owners.getFirst() != user.id()) {
            throw ApiException.forbidden("You can only delete your own job postings.");
        }
        jdbc.update("DELETE FROM jobs WHERE id = ?", id);
        audit.log(user, "JOB_DELETED", "JOB", id, RateLimitFilter.extractIp(httpReq), null);
        return Map.of("deleted", true, "id", id);
    }

    @PostMapping("/{id}/save")
    @Operation(summary = "Toggle bookmark for a job vacancy")
    public Map<String, Object> toggleSave(@PathVariable long id) {
        AuthUser user = AuthSupport.requireUser();
        Integer count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM saved_items WHERE user_id = ? AND item_type = 'JOB' AND item_id = ?",
                Integer.class, user.id(), id);
        if (count != null && count > 0) {
            jdbc.update("DELETE FROM saved_items WHERE user_id = ? AND item_type = 'JOB' AND item_id = ?", user.id(), id);
            return Map.of("saved", false);
        } else {
            jdbc.update("INSERT INTO saved_items (user_id, item_type, item_id) VALUES (?, 'JOB', ?)", user.id(), id);
            return Map.of("saved", true);
        }
    }
}
