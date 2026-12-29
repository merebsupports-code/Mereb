package et.addisbridge.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import et.addisbridge.exception.ApiException;
import et.addisbridge.security.AuthSupport;
import et.addisbridge.security.AuthUser;
import et.addisbridge.security.BidSealCryptoService;
import et.addisbridge.security.RateLimitFilter;
import et.addisbridge.service.AuditService;
import et.addisbridge.service.NotificationService;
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
import java.math.RoundingMode;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.Timestamp;
import java.sql.Types;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/tenders")
@Tag(name = "E-Bidding & Tenders", description = "Tender advertisement, criteria, Q&A, sealed bid opening ceremony, evaluation matrix, award & acceptance, contracts")
public class TendersController {
    private final JdbcTemplate jdbc;
    private final BidSealCryptoService crypto;
    private final AuditService audit;
    private final NotificationService notifications;
    private final ObjectMapper objectMapper;

    public TendersController(JdbcTemplate jdbc, BidSealCryptoService crypto, AuditService audit,
                             NotificationService notifications, ObjectMapper objectMapper) {
        this.jdbc = jdbc;
        this.crypto = crypto;
        this.audit = audit;
        this.notifications = notifications;
        this.objectMapper = objectMapper;
    }

    public record CriterionInput(String criterionType, @NotBlank String title, String description, @NotNull BigDecimal maxScore) {}

    public record TenderRequest(
            @NotBlank String title,
            String entityDisplay,
            String entityType,
            Long categoryId,
            String procurementMethod,
            @NotBlank String procurementType,
            String region,
            @NotNull BigDecimal estimatedBudgetEtb,
            BigDecimal bidSecurityEtb,
            BigDecimal documentFeeEtb,
            @NotBlank String description,
            String scopeOfWork,
            String eligibilityRequirements,
            String submissionInstructions,
            Integer technicalWeight,
            Integer financialWeight,
            BigDecimal minTechnicalScore,
            String clarificationDeadline,
            @NotBlank String submissionDeadline,
            String openingDate,
            Boolean blindEvaluation,
            String status,
            Boolean isFeatured,
            Long documentFileId,
            String amendmentNotes,
            List<CriterionInput> criteria
    ) {}

    public record AwardRequest(
            @NotNull Long bidId,
            @NotBlank String justification,
            String acceptanceLetterText,
            Integer standstillDays
    ) {}

    @GetMapping
    @Operation(summary = "Search and filter electronic tenders")
    public Map<String, Object> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String region,
            @RequestParam(required = false) String procurementType,
            @RequestParam(required = false) String procurementMethod,
            @RequestParam(required = false) String entityType,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) BigDecimal minBudget,
            @RequestParam(required = false) BigDecimal maxBudget,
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
        if (status != null && !status.isBlank()) {
            where.append(" AND t.status = ? ");
            params.add(status.toUpperCase());
        } else if (!isAdmin) {
            where.append(" AND t.status IN ('PUBLISHED','CLOSED','UNDER_EVALUATION','EVALUATED','AWARDED') ");
        }

        if (q != null && !q.isBlank()) {
            String like = "%" + q.trim().toLowerCase() + "%";
            where.append(" AND (LOWER(t.title) LIKE ? OR LOWER(t.reference_code) LIKE ? OR LOWER(t.entity_display) LIKE ? OR LOWER(t.description) LIKE ?) ");
            params.add(like); params.add(like); params.add(like); params.add(like);
        }
        if (categoryId != null) { where.append(" AND t.category_id = ? "); params.add(categoryId); }
        if (region != null && !region.isBlank()) { where.append(" AND t.region = ? "); params.add(region); }
        if (procurementType != null && !procurementType.isBlank()) { where.append(" AND t.procurement_type = ? "); params.add(procurementType.toUpperCase()); }
        if (procurementMethod != null && !procurementMethod.isBlank()) { where.append(" AND t.procurement_method = ? "); params.add(procurementMethod.toUpperCase()); }
        if (entityType != null && !entityType.isBlank()) { where.append(" AND t.entity_type = ? "); params.add(entityType.toUpperCase()); }
        if (minBudget != null) { where.append(" AND t.estimated_budget_etb >= ? "); params.add(minBudget); }
        if (maxBudget != null) { where.append(" AND t.estimated_budget_etb <= ? "); params.add(maxBudget); }

        String orderBy = switch (sort) {
            case "deadline" -> " ORDER BY t.submission_deadline ASC ";
            case "budget_desc" -> " ORDER BY t.estimated_budget_etb DESC ";
            case "budget_asc" -> " ORDER BY t.estimated_budget_etb ASC ";
            default -> " ORDER BY t.is_featured DESC, t.created_at DESC ";
        };

        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM tenders t " + where, Long.class, params.toArray());
        List<Object> qParams = new ArrayList<>(params);
        qParams.add(safeSize);
        qParams.add(offset);

        // NEVER select seal_nonce in public list queries!
        List<Map<String, Object>> items = jdbc.queryForList(
                """
                SELECT t.id, t.reference_code, t.entity_id, t.category_id, t.title, t.entity_display, t.entity_type,
                       t.procurement_method, t.procurement_type, t.region, t.estimated_budget_etb, t.bid_security_etb,
                       t.document_fee_etb, t.currency, t.description, t.technical_weight, t.financial_weight,
                       t.min_technical_score, t.publish_date, t.clarification_deadline, t.submission_deadline,
                       t.opening_date, t.is_sealed, t.blind_evaluation, t.status, t.is_featured, t.unsealed_at,
                       t.awarded_amount_etb, t.awarded_at, t.views_count, t.created_at,
                       c.name AS category_name, u.verification_status AS entity_verification_status,
                       (SELECT COUNT(*) FROM bids b WHERE b.tender_id = t.id AND b.status <> 'WITHDRAWN') AS bids_count
                FROM tenders t
                LEFT JOIN categories c ON c.id = t.category_id
                LEFT JOIN users u ON u.id = t.entity_id
                """ + where + orderBy + " LIMIT ? OFFSET ?",
                qParams.toArray()
        );

        if (user != null) {
            Set<Long> saved = new HashSet<>(jdbc.queryForList(
                    "SELECT item_id FROM saved_items WHERE user_id = ? AND item_type = 'TENDER'", Long.class, user.id()));
            for (Map<String, Object> item : items) {
                item.put("is_saved", saved.contains(((Number) item.get("id")).longValue()));
            }
        }
        return AppUtil.pagedResponse(items, total == null ? 0 : total, safePage, safeSize);
    }

    @GetMapping("/mine")
    @Operation(summary = "List tenders managed by the authenticated procurement entity or admin")
    public List<Map<String, Object>> mine() {
        AuthUser user = AuthSupport.requireRoles("PROCUREMENT_ENTITY", "ADMIN");
        String sql = """
                SELECT t.id, t.reference_code, t.entity_id, t.title, t.entity_display, t.entity_type,
                       t.procurement_type, t.procurement_method, t.region, t.estimated_budget_etb,
                       t.submission_deadline, t.is_sealed, t.status, t.technical_weight, t.financial_weight,
                       t.unsealed_at, t.awarded_amount_etb, t.created_at,
                       c.name AS category_name,
                       (SELECT COUNT(*) FROM bids b WHERE b.tender_id = t.id AND b.status <> 'WITHDRAWN') AS bids_count,
                       (SELECT COUNT(*) FROM tender_clarifications tc WHERE tc.tender_id = t.id AND tc.answer IS NULL) AS unanswered_qa
                FROM tenders t
                LEFT JOIN categories c ON c.id = t.category_id
                """;
        if (user.hasRole("ADMIN")) return jdbc.queryForList(sql + " ORDER BY t.created_at DESC");
        return jdbc.queryForList(sql + " WHERE t.entity_id = ? ORDER BY t.created_at DESC", user.id());
    }

    @GetMapping("/assigned")
    @Operation(summary = "List tenders assigned to the authenticated evaluator committee member")
    public List<Map<String, Object>> assignedToEvaluator() {
        AuthUser user = AuthSupport.requireRoles("EVALUATOR", "PROCUREMENT_ENTITY", "ADMIN");
        return jdbc.queryForList(
                """
                SELECT t.id, t.reference_code, t.title, t.entity_display, t.procurement_type, t.estimated_budget_etb,
                       t.submission_deadline, t.is_sealed, t.status, t.technical_weight, t.financial_weight,
                       t.min_technical_score, t.blind_evaluation,
                       te.role_title, te.coi_declared, te.coi_has_conflict,
                       (SELECT COUNT(*) FROM bids b WHERE b.tender_id = t.id AND b.status <> 'WITHDRAWN') AS bids_count,
                       (SELECT COUNT(*) FROM bid_evaluations be WHERE be.tender_id = t.id AND be.evaluator_id = ?) AS my_scores_count
                FROM tender_evaluators te
                JOIN tenders t ON t.id = te.tender_id
                WHERE te.evaluator_id = ?
                ORDER BY t.submission_deadline DESC
                """, user.id(), user.id());
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get full tender detail including criteria, public Q&A, and public award notice if awarded")
    public Map<String, Object> detail(@PathVariable long id) {
        List<Map<String, Object>> rows = jdbc.queryForList(
                """
                SELECT t.id, t.reference_code, t.entity_id, t.category_id, t.title, t.entity_display, t.entity_type,
                       t.procurement_method, t.procurement_type, t.region, t.estimated_budget_etb, t.bid_security_etb,
                       t.document_fee_etb, t.currency, t.description, t.scope_of_work, t.eligibility_requirements,
                       t.submission_instructions, t.technical_weight, t.financial_weight, t.min_technical_score,
                       t.publish_date, t.clarification_deadline, t.submission_deadline, t.opening_date,
                       t.is_sealed, t.blind_evaluation, t.status, t.is_featured, t.unsealed_at,
                       t.awarded_bid_id, t.awarded_amount_etb, t.award_justification, t.awarded_at,
                       t.document_file_id, t.views_count, t.amendment_notes, t.created_at,
                       c.name AS category_name, u.verification_status AS entity_verification_status,
                       f.original_name AS document_name, f.file_size AS document_size,
                       (SELECT COUNT(*) FROM bids b WHERE b.tender_id = t.id AND b.status <> 'WITHDRAWN') AS bids_count
                FROM tenders t
                LEFT JOIN categories c ON c.id = t.category_id
                LEFT JOIN users u ON u.id = t.entity_id
                LEFT JOIN stored_files f ON f.id = t.document_file_id
                WHERE t.id = ?
                """, id);
        if (rows.isEmpty()) throw ApiException.notFound("Tender not found.");
        Map<String, Object> tender = new LinkedHashMap<>(rows.getFirst());
        jdbc.update("UPDATE tenders SET views_count = views_count + 1 WHERE id = ?", id);

        tender.put("criteria", jdbc.queryForList(
                "SELECT id, criterion_type, title, description, max_score, sort_order FROM tender_criteria WHERE tender_id = ? ORDER BY sort_order, id", id));
        tender.put("clarifications", jdbc.queryForList(
                "SELECT id, asked_by_label, question, answer, answered_at, created_at FROM tender_clarifications WHERE tender_id = ? AND is_public = TRUE ORDER BY created_at DESC", id));

        // Public award notice if awarded
        List<Map<String, Object>> awards = jdbc.queryForList(
                """
                SELECT a.id, a.award_reference, a.awarded_amount_etb, a.justification, a.standstill_end_date,
                       a.supplier_accepted, a.award_hash, a.status, a.issued_at, u.organization_name AS winner_name
                FROM bid_awards a JOIN users u ON u.id = a.supplier_id
                WHERE a.tender_id = ?
                """, id);
        if (!awards.isEmpty()) tender.put("publicAward", awards.getFirst());

        // Latest opening record if unsealed
        List<Map<String, Object>> openings = jdbc.queryForList(
                "SELECT o.id, o.total_bids, o.verified_bids, o.tampered_bids, o.opening_hash, o.opening_notes, o.opened_at, u.full_name AS opened_by_name FROM bid_opening_records o JOIN users u ON u.id = o.opened_by WHERE o.tender_id = ? ORDER BY o.opened_at DESC LIMIT 1", id);
        if (!openings.isEmpty()) tender.put("openingRecord", openings.getFirst());

        AuthUser user = AuthSupport.currentUser();
        if (user != null) {
            Integer saved = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM saved_items WHERE user_id = ? AND item_type = 'TENDER' AND item_id = ?",
                    Integer.class, user.id(), id);
            tender.put("is_saved", saved != null && saved > 0);
            List<Map<String, Object>> myBid = jdbc.queryForList(
                    "SELECT id, receipt_code, bid_hash, status, revision_number, submitted_at, validity_days, delivery_timeline_days FROM bids WHERE tender_id = ? AND supplier_id = ?",
                    id, user.id());
            if (!myBid.isEmpty()) tender.put("myBid", myBid.getFirst());
        }
        return tender;
    }

    @PostMapping
    @Operation(summary = "Create and publish a new electronic tender")
    public Map<String, Object> create(@Valid @RequestBody TenderRequest req, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("PROCUREMENT_ENTITY", "ADMIN");
        int techW = req.technicalWeight() != null ? req.technicalWeight() : 70;
        int finW = req.financialWeight() != null ? req.financialWeight() : 30;
        if (techW + finW != 100 || techW < 0 || finW < 0) {
            throw ApiException.badRequest("Technical weight + Financial weight must equal 100%.");
        }

        String code = AppUtil.generateCode("TND");
        String nonce = crypto.generateNonceHex();
        String entityDisplay = req.entityDisplay() != null && !req.entityDisplay().isBlank()
                ? req.entityDisplay().trim()
                : (user.organizationName() != null ? user.organizationName() : user.fullName());
        String status = req.status() != null && !req.status().isBlank() ? req.status().toUpperCase() : "PUBLISHED";

        KeyHolder kh = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    """
                    INSERT INTO tenders (reference_code, entity_id, category_id, title, entity_display, entity_type,
                        procurement_method, procurement_type, region, estimated_budget_etb, bid_security_etb,
                        document_fee_etb, currency, description, scope_of_work, eligibility_requirements,
                        submission_instructions, technical_weight, financial_weight, min_technical_score,
                        clarification_deadline, submission_deadline, opening_date, seal_nonce, is_sealed,
                        blind_evaluation, status, is_featured, document_file_id)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ETB', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, ?, ?, ?, ?)
                    """, new String[]{"id"});
            ps.setString(1, code);
            ps.setLong(2, user.id());
            if (req.categoryId() != null) ps.setLong(3, req.categoryId()); else ps.setNull(3, Types.BIGINT);
            ps.setString(4, req.title().trim());
            ps.setString(5, entityDisplay);
            ps.setString(6, req.entityType() != null ? req.entityType().toUpperCase() : (user.organizationType() != null ? user.organizationType() : "GOVERNMENT"));
            ps.setString(7, req.procurementMethod() != null ? req.procurementMethod().toUpperCase() : "OPEN_NATIONAL");
            ps.setString(8, req.procurementType().toUpperCase());
            ps.setString(9, req.region() != null && !req.region().isBlank() ? req.region() : "Addis Ababa");
            ps.setBigDecimal(10, req.estimatedBudgetEtb());
            ps.setBigDecimal(11, req.bidSecurityEtb() != null ? req.bidSecurityEtb() : BigDecimal.ZERO);
            ps.setBigDecimal(12, req.documentFeeEtb() != null ? req.documentFeeEtb() : BigDecimal.ZERO);
            ps.setString(13, req.description());
            ps.setString(14, req.scopeOfWork());
            ps.setString(15, req.eligibilityRequirements());
            ps.setString(16, req.submissionInstructions() != null ? req.submissionInstructions() : "Submit cryptographically sealed proposal electronically via AddisBridge before deadline.");
            ps.setInt(17, techW);
            ps.setInt(18, finW);
            ps.setBigDecimal(19, req.minTechnicalScore() != null ? req.minTechnicalScore() : BigDecimal.valueOf(70));
            ps.setTimestamp(20, parseTimestamp(req.clarificationDeadline()));
            ps.setTimestamp(21, parseTimestamp(req.submissionDeadline()));
            ps.setTimestamp(22, parseTimestamp(req.openingDate()));
            ps.setString(23, nonce);
            ps.setBoolean(24, Boolean.TRUE.equals(req.blindEvaluation()));
            ps.setString(25, status);
            ps.setBoolean(26, user.hasRole("ADMIN") && Boolean.TRUE.equals(req.isFeatured()));
            if (req.documentFileId() != null) ps.setLong(27, req.documentFileId()); else ps.setNull(27, Types.BIGINT);
            return ps;
        }, kh);

        long id = kh.getKey().longValue();
        saveCriteria(id, req.criteria());
        audit.log(user, "TENDER_CREATED", "TENDER", id, RateLimitFilter.extractIp(httpReq),
                Map.of("code", code, "budgetEtb", req.estimatedBudgetEtb(), "status", status));
        return detail(id);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update or amend an electronic tender")
    public Map<String, Object> update(@PathVariable long id, @Valid @RequestBody TenderRequest req, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("PROCUREMENT_ENTITY", "ADMIN");
        Map<String, Object> existing = jdbc.queryForMap("SELECT entity_id, status, is_sealed FROM tenders WHERE id = ?", id);
        if (!user.hasRole("ADMIN") && ((Number) existing.get("entity_id")).longValue() != user.id()) {
            throw ApiException.forbidden("You can only modify your own tenders.");
        }
        int techW = req.technicalWeight() != null ? req.technicalWeight() : 70;
        int finW = req.financialWeight() != null ? req.financialWeight() : 30;
        if (techW + finW != 100) throw ApiException.badRequest("Technical weight + Financial weight must equal 100%.");

        jdbc.update(
                """
                UPDATE tenders SET category_id=?, title=?, entity_display=?, entity_type=?, procurement_method=?,
                    procurement_type=?, region=?, estimated_budget_etb=?, bid_security_etb=?, document_fee_etb=?,
                    description=?, scope_of_work=?, eligibility_requirements=?, submission_instructions=?,
                    technical_weight=?, financial_weight=?, min_technical_score=?, clarification_deadline=?,
                    submission_deadline=?, opening_date=?, blind_evaluation=?, status=?, amendment_notes=?,
                    document_file_id=COALESCE(?, document_file_id), updated_at=CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                req.categoryId(), req.title(), req.entityDisplay(), req.entityType(), req.procurementMethod(),
                req.procurementType().toUpperCase(), req.region(), req.estimatedBudgetEtb(),
                req.bidSecurityEtb() != null ? req.bidSecurityEtb() : BigDecimal.ZERO,
                req.documentFeeEtb() != null ? req.documentFeeEtb() : BigDecimal.ZERO,
                req.description(), req.scopeOfWork(), req.eligibilityRequirements(), req.submissionInstructions(),
                techW, finW, req.minTechnicalScore() != null ? req.minTechnicalScore() : BigDecimal.valueOf(70),
                parseTimestamp(req.clarificationDeadline()), parseTimestamp(req.submissionDeadline()),
                parseTimestamp(req.openingDate()), Boolean.TRUE.equals(req.blindEvaluation()),
                req.status() != null ? req.status().toUpperCase() : existing.get("status"),
                req.amendmentNotes(), req.documentFileId(), id
        );
        if (req.criteria() != null && !req.criteria().isEmpty()) {
            jdbc.update("DELETE FROM tender_criteria WHERE tender_id = ?", id);
            saveCriteria(id, req.criteria());
        }
        audit.log(user, "TENDER_UPDATED", "TENDER", id, RateLimitFilter.extractIp(httpReq), Map.of("title", req.title()));
        return detail(id);
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Update tender status (DRAFT, PUBLISHED, CLOSED, CANCELLED)")
    public Map<String, Object> updateStatus(@PathVariable long id, @RequestBody Map<String, String> body, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("PROCUREMENT_ENTITY", "ADMIN");
        long ownerId = jdbc.queryForObject("SELECT entity_id FROM tenders WHERE id = ?", Long.class, id);
        if (!user.hasRole("ADMIN") && ownerId != user.id()) throw ApiException.forbidden("Not authorized.");
        String status = body.getOrDefault("status", "CLOSED").toUpperCase();
        if (!Set.of("DRAFT", "PUBLISHED", "CLOSED", "CANCELLED").contains(status)) {
            throw ApiException.badRequest("Invalid tender status transition.");
        }
        jdbc.update("UPDATE tenders SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?", status, id);
        audit.log(user, "TENDER_STATUS_CHANGED", "TENDER", id, RateLimitFilter.extractIp(httpReq), Map.of("status", status));
        return Map.of("id", id, "status", status);
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete a draft/cancelled tender")
    public Map<String, Object> delete(@PathVariable long id, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("PROCUREMENT_ENTITY", "ADMIN");
        Map<String, Object> t = jdbc.queryForMap("SELECT entity_id, status FROM tenders WHERE id = ?", id);
        if (!user.hasRole("ADMIN") && ((Number) t.get("entity_id")).longValue() != user.id()) {
            throw ApiException.forbidden("Not authorized.");
        }
        Long bidsCount = jdbc.queryForObject("SELECT COUNT(*) FROM bids WHERE tender_id = ?", Long.class, id);
        if (bidsCount != null && bidsCount > 0 && !user.hasRole("ADMIN")) {
            throw ApiException.badRequest("Cannot delete a tender that already has submitted bids. Cancel it instead.");
        }
        jdbc.update("DELETE FROM tenders WHERE id = ?", id);
        audit.log(user, "TENDER_DELETED", "TENDER", id, RateLimitFilter.extractIp(httpReq), null);
        return Map.of("deleted", true);
    }

    @PostMapping("/{id}/save")
    @Operation(summary = "Toggle bookmark for a tender")
    public Map<String, Object> toggleSave(@PathVariable long id) {
        AuthUser user = AuthSupport.requireUser();
        Integer c = jdbc.queryForObject("SELECT COUNT(*) FROM saved_items WHERE user_id=? AND item_type='TENDER' AND item_id=?", Integer.class, user.id(), id);
        if (c != null && c > 0) {
            jdbc.update("DELETE FROM saved_items WHERE user_id=? AND item_type='TENDER' AND item_id=?", user.id(), id);
            return Map.of("saved", false);
        }
        jdbc.update("INSERT INTO saved_items (user_id, item_type, item_id) VALUES (?, 'TENDER', ?)", user.id(), id);
        return Map.of("saved", true);
    }

    // ---- Q&A CLARIFICATIONS ----

    @GetMapping("/{id}/clarifications")
    @Operation(summary = "List public Q&A clarifications for a tender")
    public List<Map<String, Object>> listClarifications(@PathVariable long id) {
        return jdbc.queryForList("SELECT id, asked_by_label, question, answer, answered_at, created_at FROM tender_clarifications WHERE tender_id = ? AND is_public = TRUE ORDER BY created_at DESC", id);
    }

    @PostMapping("/{id}/clarifications")
    @Operation(summary = "Ask a clarification question on a tender")
    public Map<String, Object> askClarification(@PathVariable long id, @RequestBody Map<String, String> body, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireUser();
        String q = body.getOrDefault("question", "").trim();
        if (q.length() < 8) throw ApiException.badRequest("Please enter a clear question (at least 8 characters).");
        String label = user.organizationName() != null && !user.organizationName().isBlank() ? user.organizationName() : "Registered Bidder";
        jdbc.update("INSERT INTO tender_clarifications (tender_id, asked_by_user_id, asked_by_label, question, is_public) VALUES (?, ?, ?, ?, TRUE)",
                id, user.id(), label, q);
        Long entityId = jdbc.queryForObject("SELECT entity_id FROM tenders WHERE id = ?", Long.class, id);
        notifications.notifyUser(entityId, "TENDER", "New Clarification Question", label + " asked a question on Tender #" + id, "#/procurement/tenders/" + id);
        audit.log(user, "CLARIFICATION_ASKED", "TENDER", id, RateLimitFilter.extractIp(httpReq), null);
        return Map.of("message", "Clarification question submitted.");
    }

    @PostMapping("/{id}/clarifications/{cid}/answer")
    @Operation(summary = "Answer a supplier clarification question")
    public Map<String, Object> answerClarification(@PathVariable long id, @PathVariable long cid, @RequestBody Map<String, String> body) {
        AuthUser user = AuthSupport.requireRoles("PROCUREMENT_ENTITY", "ADMIN");
        long entityId = jdbc.queryForObject("SELECT entity_id FROM tenders WHERE id = ?", Long.class, id);
        if (!user.hasRole("ADMIN") && entityId != user.id()) throw ApiException.forbidden("Not authorized.");
        String ans = body.getOrDefault("answer", "").trim();
        if (ans.isEmpty()) throw ApiException.badRequest("Answer cannot be empty.");
        jdbc.update("UPDATE tender_clarifications SET answer=?, answered_by=?, answered_at=CURRENT_TIMESTAMP WHERE id=? AND tender_id=?", ans, user.id(), cid, id);
        return Map.of("message", "Clarification answered publicly.");
    }

    // ---- EVALUATORS ASSIGNMENT ----

    @GetMapping("/{id}/evaluators")
    @Operation(summary = "List evaluators assigned to a tender and available evaluator pool")
    public Map<String, Object> listEvaluators(@PathVariable long id) {
        AuthUser user = AuthSupport.requireRoles("PROCUREMENT_ENTITY", "ADMIN", "EVALUATOR");
        List<Map<String, Object>> assigned = jdbc.queryForList(
                """
                SELECT te.*, u.full_name, u.email, u.organization_name
                FROM tender_evaluators te JOIN users u ON u.id = te.evaluator_id
                WHERE te.tender_id = ?
                """, id);
        List<Map<String, Object>> available = jdbc.queryForList(
                "SELECT id, full_name, email, organization_name FROM users WHERE role = 'EVALUATOR' AND is_active = TRUE ORDER BY full_name");
        return Map.of("assigned", assigned, "available", available);
    }

    @PostMapping("/{id}/evaluators")
    @Operation(summary = "Assign an evaluation committee member to a tender")
    public Map<String, Object> assignEvaluator(@PathVariable long id, @RequestBody Map<String, Object> body, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("PROCUREMENT_ENTITY", "ADMIN");
        long entityId = jdbc.queryForObject("SELECT entity_id FROM tenders WHERE id = ?", Long.class, id);
        if (!user.hasRole("ADMIN") && entityId != user.id()) throw ApiException.forbidden("Not authorized.");
        long evaluatorId = ((Number) body.get("evaluatorId")).longValue();
        String roleTitle = String.valueOf(body.getOrDefault("roleTitle", "Committee Member"));
        Integer dup = jdbc.queryForObject("SELECT COUNT(*) FROM tender_evaluators WHERE tender_id=? AND evaluator_id=?", Integer.class, id, evaluatorId);
        if (dup == null || dup == 0) {
            jdbc.update("INSERT INTO tender_evaluators (tender_id, evaluator_id, role_title) VALUES (?, ?, ?)", id, evaluatorId, roleTitle);
            notifications.notifyUser(evaluatorId, "TENDER", "Assigned to Bid Evaluation Committee",
                    "You have been assigned as " + roleTitle + " for tender #" + id + ".", "#/evaluator/workspace");
            audit.log(user, "EVALUATOR_ASSIGNED", "TENDER", id, RateLimitFilter.extractIp(httpReq), Map.of("evaluatorId", evaluatorId));
        }
        return Map.of("assigned", true);
    }

    // ---- SEALED BID VAULT & FORMAL UNSEALING CEREMONY ----

    @GetMapping("/{id}/bids")
    @Operation(summary = "List bids for a tender (strictly conceals encrypted amounts before unsealing!)")
    @SuppressWarnings("unchecked")
    public Map<String, Object> listBidsForTender(@PathVariable long id) {
        AuthUser user = AuthSupport.requireRoles("PROCUREMENT_ENTITY", "EVALUATOR", "ADMIN");
        Map<String, Object> tender = jdbc.queryForMap(
                "SELECT id, entity_id, reference_code, title, is_sealed, blind_evaluation, status, technical_weight, financial_weight, min_technical_score, submission_deadline FROM tenders WHERE id = ?", id);
        boolean isOwner = ((Number) tender.get("entity_id")).longValue() == user.id();
        boolean isEvaluator = jdbc.queryForObject("SELECT COUNT(*) FROM tender_evaluators WHERE tender_id=? AND evaluator_id=?", Integer.class, id, user.id()) > 0;
        if (!user.hasRole("ADMIN") && !isOwner && !isEvaluator) {
            throw ApiException.forbidden("You are not authorized to access bids for this tender.");
        }

        boolean isSealed = Boolean.TRUE.equals(tender.get("is_sealed"));
        boolean blind = Boolean.TRUE.equals(tender.get("blind_evaluation")) && user.hasRole("EVALUATOR");

        List<Map<String, Object>> bids;
        if (isSealed) {
            // Confidentiality guarantee: DO NOT expose financial_amount_etb, technical_proposal, or attachment_file_id!
            bids = jdbc.queryForList(
                    """
                    SELECT b.id, b.receipt_code, b.bid_hash, b.is_unsealed, b.status, b.revision_number,
                           b.submitted_at, b.updated_at, b.supplier_display,
                           SUBSTRING(b.sealed_ciphertext, 1, 36) AS ciphertext_preview
                    FROM bids b
                    WHERE b.tender_id = ? AND b.status <> 'WITHDRAWN'
                    ORDER BY b.submitted_at ASC
                    """, id);
        } else {
            bids = jdbc.queryForList(
                    """
                    SELECT b.id, b.receipt_code, b.supplier_id, b.supplier_display, b.bid_hash, b.is_unsealed,
                           b.integrity_verified, b.financial_amount_etb, b.technical_proposal, b.delivery_timeline_days,
                           b.validity_days, b.bid_security_ref, b.attachment_file_id, f.original_name AS attachment_name,
                           b.technical_score, b.financial_score, b.combined_score, b.rank_position, b.evaluation_notes,
                           b.status, b.revision_number, b.submitted_at,
                           (SELECT COUNT(*) FROM bid_evaluations be WHERE be.bid_id = b.id) AS evaluations_count
                    FROM bids b
                    LEFT JOIN stored_files f ON f.id = b.attachment_file_id
                    WHERE b.tender_id = ? AND b.status <> 'WITHDRAWN'
                    ORDER BY COALESCE(b.rank_position, 999) ASC, b.combined_score DESC, b.submitted_at ASC
                    """, id);
        }

        if (blind) {
            int idx = 1;
            for (Map<String, Object> b : bids) {
                b.put("supplier_display", "Sealed Bidder #" + (idx++));
            }
        }

        List<Map<String, Object>> evals = isSealed ? List.of() : jdbc.queryForList(
                """
                SELECT be.*, u.full_name AS evaluator_name
                FROM bid_evaluations be JOIN users u ON u.id = be.evaluator_id
                WHERE be.tender_id = ?
                ORDER BY be.submitted_at DESC
                """, id);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("tender", tender);
        res.put("bids", bids);
        res.put("evaluations", evals);
        return res;
    }

    @PostMapping("/{id}/unseal")
    @Operation(summary = "Conduct formal sealed-bid opening ceremony: decrypt AES-256-GCM payloads and verify SHA-256 hashes")
    @SuppressWarnings("unchecked")
    public Map<String, Object> unseal(@PathVariable long id, @RequestBody(required = false) Map<String, String> body,
                                      HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("PROCUREMENT_ENTITY", "ADMIN");
        Map<String, Object> tender = jdbc.queryForMap("SELECT * FROM tenders WHERE id = ?", id);
        if (!user.hasRole("ADMIN") && ((Number) tender.get("entity_id")).longValue() != user.id()) {
            throw ApiException.forbidden("Only the owning procurement entity or admin can unseal this tender.");
        }
        if (!Boolean.TRUE.equals(tender.get("is_sealed"))) {
            throw ApiException.badRequest("This tender has already been unsealed.");
        }
        Timestamp deadline = (Timestamp) tender.get("submission_deadline");
        if (deadline != null && deadline.toLocalDateTime().isAfter(LocalDateTime.now())) {
            throw ApiException.badRequest("Cannot unseal bids before the submission deadline (" + deadline + ").");
        }

        String sealNonce = String.valueOf(tender.get("seal_nonce"));
        List<Map<String, Object>> bids = jdbc.queryForList(
                "SELECT * FROM bids WHERE tender_id = ? AND status <> 'WITHDRAWN'", id);

        int verified = 0;
        int tampered = 0;
        StringBuilder openingDigestInput = new StringBuilder(id + "|" + user.id() + "|");

        for (Map<String, Object> b : bids) {
            long bidId = ((Number) b.get("id")).longValue();
            try {
                String canonicalJson = crypto.unseal(
                        id, sealNonce,
                        String.valueOf(b.get("sealed_ciphertext")),
                        String.valueOf(b.get("sealed_iv")),
                        String.valueOf(b.get("sealed_auth_tag"))
                );
                boolean ok = crypto.verifyHash(canonicalJson, String.valueOf(b.get("bid_hash")));
                Map<String, Object> payload = objectMapper.readValue(canonicalJson, Map.class);

                BigDecimal finAmt = new BigDecimal(String.valueOf(payload.get("financialAmountEtb")));
                String techProp = String.valueOf(payload.getOrDefault("technicalProposal", ""));
                Integer deliveryDays = payload.get("deliveryTimelineDays") != null ? ((Number) payload.get("deliveryTimelineDays")).intValue() : null;
                Integer validityDays = payload.get("validityDays") != null ? ((Number) payload.get("validityDays")).intValue() : 90;
                String secRef = payload.get("bidSecurityRef") != null ? String.valueOf(payload.get("bidSecurityRef")) : null;

                jdbc.update(
                        """
                        UPDATE bids SET is_unsealed=TRUE, integrity_verified=?, financial_amount_etb=?,
                            technical_proposal=?, delivery_timeline_days=?, validity_days=?, bid_security_ref=?,
                            status='OPENED', updated_at=CURRENT_TIMESTAMP
                        WHERE id = ?
                        """,
                        ok, finAmt, techProp, deliveryDays, validityDays, secRef, bidId
                );
                if (b.get("attachment_file_id") != null) {
                    jdbc.update("UPDATE stored_files SET is_sealed = FALSE WHERE id = ?", b.get("attachment_file_id"));
                }
                if (ok) verified++; else tampered++;
                openingDigestInput.append(b.get("bid_hash")).append(ok ? ":OK|" : ":FAIL|");

                notifications.notifyUser(((Number) b.get("supplier_id")).longValue(), "TENDER",
                        "Sealed Bid Formally Opened",
                        "Your bid " + b.get("receipt_code") + " was unsealed. Integrity verification: " + (ok ? "PASSED (SHA-256 verified)" : "WARNING"),
                        "#/supplier/bids");
            } catch (Exception e) {
                tampered++;
                jdbc.update("UPDATE bids SET is_unsealed=TRUE, integrity_verified=FALSE, status='FLAGGED_TAMPERED' WHERE id=?", bidId);
            }
        }

        String openingHash = crypto.sha256Hex(openingDigestInput.toString());
        String notes = body != null ? body.getOrDefault("notes", "Formal electronic bid opening ceremony completed.") : "Formal electronic bid opening ceremony completed.";

        jdbc.update(
                "INSERT INTO bid_opening_records (tender_id, opened_by, opening_notes, total_bids, verified_bids, tampered_bids, opening_hash) VALUES (?, ?, ?, ?, ?, ?, ?)",
                id, user.id(), notes, bids.size(), verified, tampered, openingHash
        );
        jdbc.update("UPDATE tenders SET is_sealed=FALSE, status='UNDER_EVALUATION', unsealed_at=CURRENT_TIMESTAMP, unsealed_by=?, updated_at=CURRENT_TIMESTAMP WHERE id=?",
                user.id(), id);

        audit.log(user, "BIDS_UNSEALED_CEREMONY", "TENDER", id, RateLimitFilter.extractIp(httpReq),
                Map.of("totalBids", bids.size(), "verified", verified, "tampered", tampered, "openingHash", openingHash));

        return Map.of("tenderId", id, "totalBids", bids.size(), "verifiedBids", verified,
                "tamperedBids", tampered, "openingHash", openingHash, "status", "UNDER_EVALUATION");
    }

    @PostMapping("/{id}/finalize-evaluation")
    @Operation(summary = "Aggregate committee technical scores, compute inverse-price financial scores, and rank bids")
    public Map<String, Object> finalizeEvaluation(@PathVariable long id, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("PROCUREMENT_ENTITY", "ADMIN");
        Map<String, Object> tender = jdbc.queryForMap("SELECT * FROM tenders WHERE id = ?", id);
        if (!user.hasRole("ADMIN") && ((Number) tender.get("entity_id")).longValue() != user.id()) {
            throw ApiException.forbidden("Not authorized.");
        }
        if (Boolean.TRUE.equals(tender.get("is_sealed"))) {
            throw ApiException.badRequest("Bids must be unsealed before finalizing evaluation.");
        }

        double techW = ((Number) tender.get("technical_weight")).doubleValue() / 100.0;
        double finW = ((Number) tender.get("financial_weight")).doubleValue() / 100.0;
        double minTech = AppUtil.toBigDecimal(tender.get("min_technical_score")).doubleValue();

        List<Map<String, Object>> bids = jdbc.queryForList(
                "SELECT id, financial_amount_etb FROM bids WHERE tender_id = ? AND status NOT IN ('WITHDRAWN','FLAGGED_TAMPERED')", id);
        if (bids.isEmpty()) throw ApiException.badRequest("No valid bids to evaluate.");

        // Compute average technical score per bid from bid_evaluations
        Map<Long, Double> avgTechMap = new HashMap<>();
        BigDecimal lowestQualifiedPrice = null;
        for (Map<String, Object> b : bids) {
            long bidId = ((Number) b.get("id")).longValue();
            Double avgTech = jdbc.queryForObject("SELECT AVG(technical_score) FROM bid_evaluations WHERE bid_id = ?", Double.class, bidId);
            double tech = avgTech != null ? avgTech : 0.0;
            avgTechMap.put(bidId, tech);
            BigDecimal price = (BigDecimal) b.get("financial_amount_etb");
            if (tech >= minTech && price != null && price.compareTo(BigDecimal.ZERO) > 0) {
                if (lowestQualifiedPrice == null || price.compareTo(lowestQualifiedPrice) < 0) {
                    lowestQualifiedPrice = price;
                }
            }
        }

        List<Map<String, Object>> scoredList = new ArrayList<>();
        for (Map<String, Object> b : bids) {
            long bidId = ((Number) b.get("id")).longValue();
            double tech = avgTechMap.getOrDefault(bidId, 0.0);
            BigDecimal price = (BigDecimal) b.get("financial_amount_etb");
            double fin = 0.0;
            boolean qualified = tech >= minTech;
            if (qualified && lowestQualifiedPrice != null && price != null && price.compareTo(BigDecimal.ZERO) > 0) {
                fin = lowestQualifiedPrice.doubleValue() / price.doubleValue() * 100.0;
            }
            double combined = tech * techW + fin * finW;
            Map<String, Object> rec = new HashMap<>();
            rec.put("bidId", bidId);
            rec.put("tech", BigDecimal.valueOf(tech).setScale(2, RoundingMode.HALF_UP));
            rec.put("fin", BigDecimal.valueOf(fin).setScale(2, RoundingMode.HALF_UP));
            rec.put("combined", BigDecimal.valueOf(combined).setScale(2, RoundingMode.HALF_UP));
            rec.put("qualified", qualified);
            scoredList.add(rec);
        }

        scoredList.sort((a, b) -> {
            boolean qa = (boolean) a.get("qualified");
            boolean qb = (boolean) b.get("qualified");
            if (qa != qb) return qa ? -1 : 1;
            return ((BigDecimal) b.get("combined")).compareTo((BigDecimal) a.get("combined"));
        });

        int rank = 1;
        for (Map<String, Object> s : scoredList) {
            boolean q = (boolean) s.get("qualified");
            jdbc.update(
                    "UPDATE bids SET technical_score=?, financial_score=?, combined_score=?, rank_position=?, status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?",
                    s.get("tech"), s.get("fin"), s.get("combined"), rank++, q ? "EVALUATED_QUALIFIED" : "DISQUALIFIED_TECH", s.get("bidId")
            );
        }

        jdbc.update("UPDATE tenders SET status='EVALUATED', updated_at=CURRENT_TIMESTAMP WHERE id=?", id);
        audit.log(user, "EVALUATION_FINALIZED", "TENDER", id, RateLimitFilter.extractIp(httpReq), Map.of("bidsRanked", scoredList.size()));
        return Map.of("tenderId", id, "status", "EVALUATED", "rankings", scoredList);
    }

    @PostMapping("/{id}/award")
    @Operation(summary = "Issue formal Bid Acceptance & Letter of Award and create Procurement Contract")
    public Map<String, Object> awardTender(@PathVariable long id, @Valid @RequestBody AwardRequest req,
                                           HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("PROCUREMENT_ENTITY", "ADMIN");
        Map<String, Object> tender = jdbc.queryForMap("SELECT * FROM tenders WHERE id = ?", id);
        if (!user.hasRole("ADMIN") && ((Number) tender.get("entity_id")).longValue() != user.id()) {
            throw ApiException.forbidden("Not authorized.");
        }
        if (Boolean.TRUE.equals(tender.get("is_sealed"))) {
            throw ApiException.badRequest("Cannot award a tender while bids are still sealed.");
        }
        if ("AWARDED".equals(tender.get("status"))) {
            throw ApiException.conflict("This tender has already been awarded.");
        }

        Map<String, Object> winBid = jdbc.queryForMap("SELECT * FROM bids WHERE id = ? AND tender_id = ?", req.bidId(), id);
        long supplierId = ((Number) winBid.get("supplier_id")).longValue();
        BigDecimal awardAmount = AppUtil.toBigDecimal(winBid.get("financial_amount_etb"));
        String awardRef = AppUtil.generateCode("AWD");
        int standstillDays = AppUtil.safeInt(req.standstillDays(), 7, 0, 30);
        LocalDate standstillEnd = LocalDate.now().plusDays(standstillDays);

        String letter = req.acceptanceLetterText() != null && !req.acceptanceLetterText().isBlank()
                ? req.acceptanceLetterText()
                : "LETTER OF BID ACCEPTANCE & AWARD\n\n" +
                  "Reference: " + awardRef + "\n" +
                  "Tender: " + tender.get("reference_code") + " — " + tender.get("title") + "\n" +
                  "Procuring Entity: " + tender.get("entity_display") + "\n" +
                  "Awarded Supplier/Contractor: " + winBid.get("supplier_display") + "\n" +
                  "Accepted Bid Amount: ETB " + awardAmount.toPlainString() + "\n\n" +
                  "Following the formal electronic opening ceremony and multi-criteria evaluation, we are pleased to notify you that your bid has been selected as the most economically advantageous tender. " +
                  "Subject to the standstill period ending " + standstillEnd + ", please confirm acceptance and submit your performance security to execute the formal procurement contract.\n\n" +
                  "Evaluation Justification: " + req.justification();

        String awardHash = crypto.sha256Hex(awardRef + "|" + id + "|" + req.bidId() + "|" + awardAmount + "|" + letter);

        KeyHolder kh = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    """
                    INSERT INTO bid_awards (award_reference, tender_id, bid_id, entity_id, supplier_id, awarded_amount_etb,
                        justification, acceptance_letter_text, standstill_end_date, supplier_accepted, award_hash, status, issued_by)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, FALSE, ?, 'ISSUED', ?)
                    """, new String[]{"id"});
            ps.setString(1, awardRef);
            ps.setLong(2, id);
            ps.setLong(3, req.bidId());
            ps.setLong(4, ((Number) tender.get("entity_id")).longValue());
            ps.setLong(5, supplierId);
            ps.setBigDecimal(6, awardAmount);
            ps.setString(7, req.justification());
            ps.setString(8, letter);
            ps.setDate(9, Date.valueOf(standstillEnd));
            ps.setString(10, awardHash);
            ps.setLong(11, user.id());
            return ps;
        }, kh);
        long awardId = kh.getKey().longValue();

        // Update winner & non-winner bid statuses
        jdbc.update("UPDATE bids SET status='AWARDED', updated_at=CURRENT_TIMESTAMP WHERE id=?", req.bidId());
        jdbc.update("UPDATE bids SET status='NOT_SELECTED', updated_at=CURRENT_TIMESTAMP WHERE tender_id=? AND id<>? AND status<>'WITHDRAWN'", id, req.bidId());
        jdbc.update("UPDATE tenders SET status='AWARDED', awarded_bid_id=?, awarded_supplier_id=?, awarded_amount_etb=?, award_justification=?, awarded_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?",
                req.bidId(), supplierId, awardAmount, req.justification(), id);

        // Notify winning & unsuccessful bidders
        notifications.notifyUser(supplierId, "AWARD",
                "Congratulations — Tender Awarded!",
                "Your bid for " + tender.get("title") + " was accepted at ETB " + awardAmount + " (" + awardRef + ").",
                "#/supplier/bids");
        List<Long> otherSuppliers = jdbc.queryForList("SELECT supplier_id FROM bids WHERE tender_id=? AND id<>? AND status<>'WITHDRAWN'", Long.class, id, req.bidId());
        for (Long sid : otherSuppliers) {
            notifications.notifyUser(sid, "TENDER", "Tender Award Notice Published",
                    "Evaluation concluded for " + tender.get("reference_code") + ". Your bid was not selected in this round.",
                    "#/supplier/bids");
        }

        // Auto-create procurement contract + 3 standard milestones
        String contractCode = AppUtil.generateCode("PRC");
        int deliveryDays = winBid.get("delivery_timeline_days") != null ? ((Number) winBid.get("delivery_timeline_days")).intValue() : 90;
        LocalDate startDate = LocalDate.now().plusDays(Math.max(7, standstillDays));
        LocalDate endDate = startDate.plusDays(deliveryDays);
        BigDecimal perfBond = awardAmount.multiply(new BigDecimal("0.10")).setScale(2, RoundingMode.HALF_UP);

        KeyHolder ckh = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    """
                    INSERT INTO procurement_contracts (contract_code, award_id, tender_id, entity_id, supplier_id,
                        title, contract_value_etb, start_date, end_date, performance_bond_etb, status, progress_percent)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_ACCEPTANCE', 0)
                    """, new String[]{"id"});
            ps.setString(1, contractCode);
            ps.setLong(2, awardId);
            ps.setLong(3, id);
            ps.setLong(4, ((Number) tender.get("entity_id")).longValue());
            ps.setLong(5, supplierId);
            ps.setString(6, String.valueOf(tender.get("title")));
            ps.setBigDecimal(7, awardAmount);
            ps.setDate(8, Date.valueOf(startDate));
            ps.setDate(9, Date.valueOf(endDate));
            ps.setBigDecimal(10, perfBond);
            return ps;
        }, ckh);
        long contractId = ckh.getKey().longValue();

        BigDecimal m1 = awardAmount.multiply(new BigDecimal("0.30")).setScale(2, RoundingMode.HALF_UP);
        BigDecimal m2 = awardAmount.multiply(new BigDecimal("0.40")).setScale(2, RoundingMode.HALF_UP);
        BigDecimal m3 = awardAmount.subtract(m1).subtract(m2);
        jdbc.update("INSERT INTO contract_milestones (contract_id, title, description, amount_etb, due_date, status, sort_order) VALUES (?, 'Mobilization & Performance Security', 'Initial mobilization, work plan approval, and 10% bond.', ?, ?, 'PENDING', 1)",
                contractId, m1, Date.valueOf(startDate.plusDays(Math.max(10, deliveryDays / 4))));
        jdbc.update("INSERT INTO contract_milestones (contract_id, title, description, amount_etb, due_date, status, sort_order) VALUES (?, 'Midterm Delivery & Quality Inspection', 'Core delivery/works milestone verified by technical team.', ?, ?, 'PENDING', 2)",
                contractId, m2, Date.valueOf(startDate.plusDays(Math.max(20, deliveryDays / 2))));
        jdbc.update("INSERT INTO contract_milestones (contract_id, title, description, amount_etb, due_date, status, sort_order) VALUES (?, 'Final Commissioning & Handover', 'Complete acceptance certificate and warranty documentation.', ?, ?, 'PENDING', 3)",
                contractId, m3, Date.valueOf(endDate));

        audit.log(user, "TENDER_AWARDED", "TENDER", id, RateLimitFilter.extractIp(httpReq),
                Map.of("awardReference", awardRef, "awardedAmountEtb", awardAmount, "contractCode", contractCode, "awardHash", awardHash));

        return Map.of("awardId", awardId, "awardReference", awardRef, "awardHash", awardHash,
                "contractCode", contractCode, "contractId", contractId, "status", "AWARDED");
    }

    @GetMapping("/contracts")
    @Operation(summary = "List procurement contracts and delivery milestones")
    public List<Map<String, Object>> listContracts() {
        AuthUser user = AuthSupport.requireUser();
        String base = """
                SELECT pc.*, t.reference_code AS tender_ref, a.award_reference, a.acceptance_letter_text,
                       a.award_hash, a.supplier_accepted, e.organization_name AS entity_org,
                       s.organization_name AS supplier_org
                FROM procurement_contracts pc
                JOIN tenders t ON t.id = pc.tender_id
                JOIN bid_awards a ON a.id = pc.award_id
                JOIN users e ON e.id = pc.entity_id
                JOIN users s ON s.id = pc.supplier_id
                """;
        List<Map<String, Object>> rows;
        if (user.hasRole("ADMIN")) rows = jdbc.queryForList(base + " ORDER BY pc.created_at DESC");
        else if (user.hasRole("SUPPLIER")) rows = jdbc.queryForList(base + " WHERE pc.supplier_id = ? ORDER BY pc.created_at DESC", user.id());
        else rows = jdbc.queryForList(base + " WHERE pc.entity_id = ? ORDER BY pc.created_at DESC", user.id());

        for (Map<String, Object> r : rows) {
            long cid = ((Number) r.get("id")).longValue();
            r.put("milestones", jdbc.queryForList("SELECT * FROM contract_milestones WHERE contract_id = ? ORDER BY sort_order, id", cid));
        }
        return rows;
    }

    @PostMapping("/contracts/{contractId}/accept")
    @Operation(summary = "Winning supplier formally accepts the awarded contract")
    public Map<String, Object> acceptAwardContract(@PathVariable long contractId, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("SUPPLIER");
        Map<String, Object> pc = jdbc.queryForMap("SELECT * FROM procurement_contracts WHERE id = ?", contractId);
        if (((Number) pc.get("supplier_id")).longValue() != user.id()) throw ApiException.forbidden("Not your contract.");
        jdbc.update("UPDATE bid_awards SET supplier_accepted=TRUE, supplier_accepted_at=CURRENT_TIMESTAMP, status='ACCEPTED' WHERE id=?", pc.get("award_id"));
        jdbc.update("UPDATE procurement_contracts SET status='ACTIVE', updated_at=CURRENT_TIMESTAMP WHERE id=?", contractId);
        notifications.notifyUser(((Number) pc.get("entity_id")).longValue(), "AWARD",
                "Award Accepted by Supplier",
                user.organizationName() + " formally accepted contract " + pc.get("contract_code") + ".",
                "#/procurement/tenders/" + pc.get("tender_id"));
        audit.log(user, "AWARD_ACCEPTED_BY_SUPPLIER", "PROCUREMENT_CONTRACT", contractId, RateLimitFilter.extractIp(httpReq), null);
        return Map.of("status", "ACTIVE", "accepted", true);
    }

    @PatchMapping("/milestones/{milestoneId}")
    @Operation(summary = "Update procurement contract milestone progress/verification")
    public Map<String, Object> updateMilestone(@PathVariable long milestoneId, @RequestBody Map<String, String> body) {
        AuthUser user = AuthSupport.requireUser();
        Map<String, Object> m = jdbc.queryForMap(
                "SELECT m.*, pc.entity_id, pc.supplier_id, pc.id AS pc_id FROM contract_milestones m JOIN procurement_contracts pc ON pc.id=m.contract_id WHERE m.id=?",
                milestoneId);
        boolean isEntity = ((Number) m.get("entity_id")).longValue() == user.id();
        boolean isSupplier = ((Number) m.get("supplier_id")).longValue() == user.id();
        if (!user.hasRole("ADMIN") && !isEntity && !isSupplier) throw ApiException.forbidden("Not authorized.");

        String status = body.getOrDefault("status", "IN_PROGRESS").toUpperCase();
        String notes = body.getOrDefault("notes", "");
        if ("VERIFIED".equals(status) && !isEntity && !user.hasRole("ADMIN")) {
            throw ApiException.forbidden("Only the procuring entity can verify milestone completion.");
        }
        jdbc.update(
                "UPDATE contract_milestones SET status=?, supplier_notes=COALESCE(?, supplier_notes), verified_at=CASE WHEN ?='VERIFIED' THEN CURRENT_TIMESTAMP ELSE verified_at END WHERE id=?",
                status, notes.isBlank() ? null : notes, status, milestoneId
        );

        long pcId = ((Number) m.get("pc_id")).longValue();
        List<String> statuses = jdbc.queryForList("SELECT status FROM contract_milestones WHERE contract_id = ?", String.class, pcId);
        long done = statuses.stream().filter("VERIFIED"::equals).count();
        int pct = statuses.isEmpty() ? 0 : (int) Math.round(done * 100.0 / statuses.size());
        jdbc.update("UPDATE procurement_contracts SET progress_percent=?, status=CASE WHEN ?=100 THEN 'COMPLETED' ELSE status END, updated_at=CURRENT_TIMESTAMP WHERE id=?",
                pct, pct, pcId);
        return Map.of("id", milestoneId, "status", status, "progressPercent", pct);
    }

    private void saveCriteria(long tenderId, List<CriterionInput> criteria) {
        if (criteria == null || criteria.isEmpty()) {
            jdbc.update("INSERT INTO tender_criteria (tender_id, criterion_type, title, description, max_score, sort_order) VALUES (?, 'TECHNICAL', 'Company Experience & Past Performance', 'Relevant completed assignments in the past 5 years.', 30, 1)", tenderId);
            jdbc.update("INSERT INTO tender_criteria (tender_id, criterion_type, title, description, max_score, sort_order) VALUES (?, 'TECHNICAL', 'Technical Compliance & Methodology', 'Conformance to technical specifications and work plan.', 45, 2)", tenderId);
            jdbc.update("INSERT INTO tender_criteria (tender_id, criterion_type, title, description, max_score, sort_order) VALUES (?, 'TECHNICAL', 'Key Personnel & Delivery Capacity', 'Qualifications of team lead and logistics capacity.', 25, 3)", tenderId);
            return;
        }
        int order = 1;
        for (CriterionInput c : criteria) {
            jdbc.update("INSERT INTO tender_criteria (tender_id, criterion_type, title, description, max_score, sort_order) VALUES (?, ?, ?, ?, ?, ?)",
                    tenderId, c.criterionType() != null ? c.criterionType().toUpperCase() : "TECHNICAL", c.title(), c.description(), c.maxScore(), order++);
        }
    }

    private Timestamp parseTimestamp(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String norm = raw.trim().replace("T", " ");
        if (norm.length() == 10) norm += " 23:59:59";
        else if (norm.length() == 16) norm += ":00";
        return Timestamp.valueOf(norm);
    }
}
