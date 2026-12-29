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
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.sql.PreparedStatement;
import java.sql.Timestamp;
import java.sql.Types;
import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/bids")
@Tag(name = "Sealed Bids & Evaluation", description = "AES-256-GCM encrypted sealed bid submission, revision, withdrawal, COI declaration, and scoring")
public class BidsController {
    private final JdbcTemplate jdbc;
    private final BidSealCryptoService crypto;
    private final AuditService audit;
    private final NotificationService notifications;
    private final ObjectMapper objectMapper;

    public BidsController(JdbcTemplate jdbc, BidSealCryptoService crypto, AuditService audit,
                          NotificationService notifications, ObjectMapper objectMapper) {
        this.jdbc = jdbc;
        this.crypto = crypto;
        this.audit = audit;
        this.notifications = notifications;
        this.objectMapper = objectMapper;
    }

    public record BidSubmitRequest(
            @NotNull Long tenderId,
            @NotNull @DecimalMin("1.00") BigDecimal financialAmountEtb,
            @NotBlank String technicalProposal,
            Integer deliveryTimelineDays,
            Integer validityDays,
            String bidSecurityRef,
            Long attachmentFileId
    ) {}

    public record CoiRequest(boolean hasConflict, String notes) {}

    public record EvalScoreRequest(
            @NotNull Long bidId,
            @NotNull BigDecimal technicalScore,
            BigDecimal financialScore,
            String criteriaScoresJson,
            String comments,
            String recommendation
    ) {}

    @PostMapping
    @Operation(summary = "Submit or revise an AES-256-GCM encrypted sealed bid before the tender deadline")
    public Map<String, Object> submitOrRevise(@Valid @RequestBody BidSubmitRequest req, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("SUPPLIER", "ADMIN");
        Map<String, Object> tender = jdbc.queryForMap(
                "SELECT id, entity_id, reference_code, title, status, is_sealed, seal_nonce, submission_deadline FROM tenders WHERE id = ?",
                req.tenderId());

        if (!"PUBLISHED".equals(tender.get("status")) || !Boolean.TRUE.equals(tender.get("is_sealed"))) {
            throw ApiException.badRequest("This tender is not open for bid submission.");
        }
        Timestamp deadline = (Timestamp) tender.get("submission_deadline");
        if (deadline != null && deadline.toLocalDateTime().isBefore(LocalDateTime.now())) {
            throw ApiException.badRequest("The submission deadline for this tender has passed.");
        }

        // Build deterministic canonical JSON payload for hashing & AES-256-GCM encryption
        Map<String, Object> canonical = new LinkedHashMap<>();
        canonical.put("tenderId", req.tenderId());
        canonical.put("supplierId", user.id());
        canonical.put("financialAmountEtb", req.financialAmountEtb().setScale(2, java.math.RoundingMode.HALF_UP).toPlainString());
        canonical.put("technicalProposal", req.technicalProposal().trim());
        canonical.put("deliveryTimelineDays", AppUtil.safeInt(req.deliveryTimelineDays(), 60, 1, 1825));
        canonical.put("validityDays", AppUtil.safeInt(req.validityDays(), 90, 15, 365));
        canonical.put("bidSecurityRef", req.bidSecurityRef() == null ? "" : req.bidSecurityRef().trim());

        String canonicalJson;
        try {
            canonicalJson = objectMapper.writeValueAsString(canonical);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to serialize sealed bid payload", e);
        }

        String sealNonce = String.valueOf(tender.get("seal_nonce"));
        BidSealCryptoService.SealedPayload sealed = crypto.seal(req.tenderId(), sealNonce, canonicalJson);
        String supplierDisplay = user.organizationName() != null && !user.organizationName().isBlank() ? user.organizationName() : user.fullName();

        List<Map<String, Object>> existing = jdbc.queryForList(
                "SELECT id, receipt_code, revision_number FROM bids WHERE tender_id = ? AND supplier_id = ?",
                req.tenderId(), user.id());

        long bidId;
        String receiptCode;
        int revision;
        if (!existing.isEmpty()) {
            bidId = ((Number) existing.getFirst().get("id")).longValue();
            receiptCode = String.valueOf(existing.getFirst().get("receipt_code"));
            revision = ((Number) existing.getFirst().get("revision_number")).intValue() + 1;
            jdbc.update(
                    """
                    UPDATE bids SET sealed_ciphertext=?, sealed_iv=?, sealed_auth_tag=?, bid_hash=?,
                        attachment_file_id=COALESCE(?, attachment_file_id), status='SEALED_SUBMITTED',
                        revision_number=?, withdrawn_at=NULL, updated_at=CURRENT_TIMESTAMP
                    WHERE id = ?
                    """,
                    sealed.ciphertextB64(), sealed.ivB64(), sealed.authTagB64(), sealed.commitmentHashHex(),
                    req.attachmentFileId(), revision, bidId
            );
            audit.log(user, "SEALED_BID_REVISED", "BID", bidId, RateLimitFilter.extractIp(httpReq),
                    Map.of("tenderId", req.tenderId(), "revision", revision, "bidHash", sealed.commitmentHashHex()));
        } else {
            receiptCode = AppUtil.generateCode("BID");
            revision = 1;
            KeyHolder kh = new GeneratedKeyHolder();
            final String rCode = receiptCode;
            jdbc.update(con -> {
                PreparedStatement ps = con.prepareStatement(
                        """
                        INSERT INTO bids (receipt_code, tender_id, supplier_id, supplier_display,
                            sealed_ciphertext, sealed_iv, sealed_auth_tag, bid_hash, is_unsealed,
                            attachment_file_id, status, revision_number)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, FALSE, ?, 'SEALED_SUBMITTED', 1)
                        """, new String[]{"id"});
                ps.setString(1, rCode);
                ps.setLong(2, req.tenderId());
                ps.setLong(3, user.id());
                ps.setString(4, supplierDisplay);
                ps.setString(5, sealed.ciphertextB64());
                ps.setString(6, sealed.ivB64());
                ps.setString(7, sealed.authTagB64());
                ps.setString(8, sealed.commitmentHashHex());
                if (req.attachmentFileId() != null) ps.setLong(9, req.attachmentFileId()); else ps.setNull(9, Types.BIGINT);
                return ps;
            }, kh);
            bidId = kh.getKey().longValue();

            // Mark attached file sealed so no one can download it before opening
            if (req.attachmentFileId() != null) {
                jdbc.update("UPDATE stored_files SET is_sealed=TRUE, entity_type='BID', entity_id=? WHERE id=? AND owner_user_id=?",
                        bidId, req.attachmentFileId(), user.id());
            }

            notifications.notifyUser(((Number) tender.get("entity_id")).longValue(), "TENDER",
                    "New Sealed Bid Deposited",
                    "A cryptographically sealed bid was received for " + tender.get("reference_code") + " (Receipt: " + receiptCode + ").",
                    "#/procurement/tenders/" + req.tenderId());
            audit.log(user, "SEALED_BID_SUBMITTED", "BID", bidId, RateLimitFilter.extractIp(httpReq),
                    Map.of("tenderId", req.tenderId(), "receiptCode", receiptCode, "bidHash", sealed.commitmentHashHex()));
        }

        // Return cryptographic receipt WITHOUT storing or returning plaintext in DB before unsealing
        return Map.of(
                "bidId", bidId,
                "receiptCode", receiptCode,
                "tenderReference", tender.get("reference_code"),
                "bidHashSha256", sealed.commitmentHashHex(),
                "cipherAlgorithm", "AES-256-GCM",
                "revisionNumber", revision,
                "status", "SEALED_SUBMITTED",
                "message", "Your bid is encrypted with AES-256-GCM and locked in the electronic vault until formal opening."
        );
    }

    @GetMapping("/mine")
    @Operation(summary = "List bids submitted by the authenticated supplier/contractor")
    public List<Map<String, Object>> myBids() {
        AuthUser user = AuthSupport.requireRoles("SUPPLIER", "ADMIN");
        return jdbc.queryForList(
                """
                SELECT b.id, b.receipt_code, b.tender_id, b.bid_hash, b.is_unsealed, b.integrity_verified,
                       b.financial_amount_etb, b.delivery_timeline_days, b.validity_days, b.bid_security_ref,
                       b.technical_score, b.financial_score, b.combined_score, b.rank_position,
                       b.status, b.revision_number, b.submitted_at, b.updated_at,
                       t.reference_code AS tender_ref, t.title AS tender_title, t.entity_display,
                       t.estimated_budget_etb, t.submission_deadline, t.status AS tender_status, t.is_sealed,
                       a.award_reference, a.acceptance_letter_text, a.award_hash, a.supplier_accepted
                FROM bids b
                JOIN tenders t ON t.id = b.tender_id
                LEFT JOIN bid_awards a ON a.bid_id = b.id
                WHERE b.supplier_id = ?
                ORDER BY b.submitted_at DESC
                """, user.id());
    }

    @PostMapping("/{id}/withdraw")
    @Operation(summary = "Withdraw a sealed bid before the tender submission deadline")
    public Map<String, Object> withdraw(@PathVariable long id, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("SUPPLIER");
        Map<String, Object> row = jdbc.queryForMap(
                "SELECT b.supplier_id, b.tender_id, t.is_sealed, t.submission_deadline FROM bids b JOIN tenders t ON t.id=b.tender_id WHERE b.id=?",
                id);
        if (((Number) row.get("supplier_id")).longValue() != user.id()) throw ApiException.forbidden("Not your bid.");
        if (!Boolean.TRUE.equals(row.get("is_sealed"))) throw ApiException.badRequest("Cannot withdraw a bid after formal opening.");
        Timestamp dl = (Timestamp) row.get("submission_deadline");
        if (dl != null && dl.toLocalDateTime().isBefore(LocalDateTime.now())) {
            throw ApiException.badRequest("Submission deadline has already passed.");
        }
        jdbc.update("UPDATE bids SET status='WITHDRAWN', withdrawn_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?", id);
        audit.log(user, "BID_WITHDRAWN", "BID", id, RateLimitFilter.extractIp(httpReq), null);
        return Map.of("id", id, "status", "WITHDRAWN");
    }

    @PostMapping("/tenders/{tenderId}/coi")
    @Operation(summary = "Submit evaluator Conflict of Interest (COI) declaration before scoring")
    public Map<String, Object> declareCoi(@PathVariable long tenderId, @RequestBody CoiRequest req, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("EVALUATOR", "PROCUREMENT_ENTITY", "ADMIN");
        int updated = jdbc.update(
                "UPDATE tender_evaluators SET coi_declared=TRUE, coi_has_conflict=?, coi_notes=?, coi_declared_at=CURRENT_TIMESTAMP WHERE tender_id=? AND evaluator_id=?",
                req.hasConflict(), req.notes(), tenderId, user.id()
        );
        if (updated == 0) throw ApiException.forbidden("You are not assigned to this tender's evaluation committee.");
        audit.log(user, "COI_DECLARED", "TENDER", tenderId, RateLimitFilter.extractIp(httpReq), Map.of("hasConflict", req.hasConflict()));
        return Map.of("declared", true, "hasConflict", req.hasConflict());
    }

    @PostMapping("/evaluations")
    @Operation(summary = "Submit independent technical evaluation score for an unsealed bid")
    public Map<String, Object> submitEvaluation(@Valid @RequestBody EvalScoreRequest req, HttpServletRequest httpReq) {
        AuthUser user = AuthSupport.requireRoles("EVALUATOR", "PROCUREMENT_ENTITY", "ADMIN");
        Map<String, Object> bid = jdbc.queryForMap(
                "SELECT b.id, b.tender_id, b.is_unsealed, t.entity_id FROM bids b JOIN tenders t ON t.id=b.tender_id WHERE b.id=?",
                req.bidId());
        if (!Boolean.TRUE.equals(bid.get("is_unsealed"))) {
            throw ApiException.badRequest("Bids cannot be evaluated before the formal unsealing ceremony.");
        }
        long tenderId = ((Number) bid.get("tender_id")).longValue();

        // Enforce COI check for evaluators
        if (user.hasRole("EVALUATOR")) {
            List<Map<String, Object>> assign = jdbc.queryForList(
                    "SELECT coi_declared, coi_has_conflict FROM tender_evaluators WHERE tender_id=? AND evaluator_id=?",
                    tenderId, user.id());
            if (assign.isEmpty()) throw ApiException.forbidden("You are not assigned to evaluate this tender.");
            if (!Boolean.TRUE.equals(assign.getFirst().get("coi_declared"))) {
                throw ApiException.badRequest("Please submit your Conflict of Interest declaration before scoring bids.");
            }
            if (Boolean.TRUE.equals(assign.getFirst().get("coi_has_conflict"))) {
                throw ApiException.forbidden("You declared a conflict of interest and cannot score this tender.");
            }
        } else if (!user.hasRole("ADMIN") && ((Number) bid.get("entity_id")).longValue() != user.id()) {
            throw ApiException.forbidden("Not authorized.");
        }

        if (req.technicalScore().doubleValue() < 0 || req.technicalScore().doubleValue() > 100) {
            throw ApiException.badRequest("Technical score must be between 0 and 100.");
        }

        Integer exists = jdbc.queryForObject("SELECT COUNT(*) FROM bid_evaluations WHERE bid_id=? AND evaluator_id=?", Integer.class, req.bidId(), user.id());
        if (exists != null && exists > 0) {
            jdbc.update(
                    "UPDATE bid_evaluations SET technical_score=?, financial_score=?, criteria_scores_json=?, comments=?, recommendation=?, submitted_at=CURRENT_TIMESTAMP WHERE bid_id=? AND evaluator_id=?",
                    req.technicalScore(), req.financialScore() != null ? req.financialScore() : BigDecimal.ZERO,
                    req.criteriaScoresJson(), req.comments(), req.recommendation() != null ? req.recommendation() : "QUALIFIED",
                    req.bidId(), user.id()
            );
        } else {
            jdbc.update(
                    "INSERT INTO bid_evaluations (tender_id, bid_id, evaluator_id, technical_score, financial_score, criteria_scores_json, comments, recommendation) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    tenderId, req.bidId(), user.id(), req.technicalScore(),
                    req.financialScore() != null ? req.financialScore() : BigDecimal.ZERO,
                    req.criteriaScoresJson(), req.comments(), req.recommendation() != null ? req.recommendation() : "QUALIFIED"
            );
        }
        audit.log(user, "BID_EVALUATION_SUBMITTED", "BID", req.bidId(), RateLimitFilter.extractIp(httpReq),
                Map.of("tenderId", tenderId, "technicalScore", req.technicalScore()));
        return Map.of("saved", true, "bidId", req.bidId(), "technicalScore", req.technicalScore());
    }
}
