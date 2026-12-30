package com.addisbridge.controller;

import com.addisbridge.entity.*;
import com.addisbridge.exception.GlobalExceptionHandler.ApiException;
import com.addisbridge.repository.*;
import com.addisbridge.security.AuthUser;
import com.addisbridge.security.CryptoService;
import com.addisbridge.service.PlatformService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api")
public class TenderAndBidController {
    private final TenderRepository tenderRepo;
    private final EvaluationCriterionRepository critRepo;
    private final EvaluationCommitteeRepository commRepo;
    private final BidRepository bidRepo;
    private final BidEvaluationRepository evalRepo;
    private final BidAwardRepository awardRepo;
    private final UserRepository userRepo;
    private final CryptoService crypto;
    private final PlatformService platform;
    private final com.addisbridge.service.SecurityHubService hub;
    private final ObjectMapper om;

    public TenderAndBidController(TenderRepository tenderRepo, EvaluationCriterionRepository critRepo,
                                  EvaluationCommitteeRepository commRepo, BidRepository bidRepo,
                                  BidEvaluationRepository evalRepo, BidAwardRepository awardRepo,
                                  UserRepository userRepo, CryptoService crypto, PlatformService platform,
                                  com.addisbridge.service.SecurityHubService hub, ObjectMapper om) {
        this.tenderRepo = tenderRepo; this.critRepo = critRepo; this.commRepo = commRepo;
        this.bidRepo = bidRepo; this.evalRepo = evalRepo; this.awardRepo = awardRepo;
        this.userRepo = userRepo; this.crypto = crypto; this.platform = platform; this.hub = hub; this.om = om;
    }

    @GetMapping("/tenders")
    public List<Map<String, Object>> listTenders(@RequestParam(required = false) String q,
                                                 @RequestParam(required = false) String status,
                                                 @RequestParam(required = false) String type,
                                                 @RequestParam(required = false) Boolean mine,
                                                 Authentication auth) {
        List<Tender> list;
        if (Boolean.TRUE.equals(mine) && auth != null) {
            AuthUser au = (AuthUser) auth.getPrincipal();
            list = au.isAny("SUPER_ADMIN", "EVALUATION_COMMITTEE")
                    ? tenderRepo.findAllByOrderByCreatedAtDesc() : tenderRepo.findByCreatedByIdOrderByCreatedAtDesc(au.id());
        } else list = tenderRepo.findAllByOrderByCreatedAtDesc();
        return list.stream()
                .filter(t -> q == null || q.isBlank() || (t.getTitle() + " " + t.getRefCode() + " " + t.getEntityName()).toLowerCase().contains(q.toLowerCase()))
                .filter(t -> status == null || status.isBlank() || status.equalsIgnoreCase(t.getStatus()))
                .filter(t -> type == null || type.isBlank() || type.equalsIgnoreCase(t.getProcurementType()))
                .map(this::tenderDto).toList();
    }

    @GetMapping("/tenders/{id}")
    public Map<String, Object> tenderDetail(@PathVariable Long id) {
        Tender t = tenderRepo.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Tender not found"));
        Map<String, Object> m = new LinkedHashMap<>(tenderDto(t));
        m.put("criteria", critRepo.findByTenderId(id));
        awardRepo.findByTenderId(id).ifPresent(a -> m.put("award", Map.of(
                "awardRef", a.getAwardRef(), "amountEtb", a.getAwardedAmountEtb(),
                "letter", a.getAwardLetter(), "hash", a.getAwardHash(), "implementationStatus", a.getImplementationStatus(),
                "awardPdfUrl", "/api/reports/award/" + id + "/pdf"
        )));
        return m;
    }

    @PostMapping("/tenders")
    public Map<String, Object> createTender(@RequestBody Map<String, Object> b, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        int tw = Integer.parseInt(String.valueOf(b.getOrDefault("technicalWeight", "70")));
        int fw = Integer.parseInt(String.valueOf(b.getOrDefault("financialWeight", "30")));
        if (tw + fw != 100) throw new ApiException(HttpStatus.BAD_REQUEST, "Technical + Financial weight must equal 100%.");
        User u = userRepo.findById(au.id()).orElseThrow();
        Tender t = new Tender();
        t.setRefCode("TND-" + LocalDate.now().getYear() + "-" + (1000 + new Random().nextInt(8999)));
        t.setCreatedBy(u); t.setTitle(String.valueOf(b.get("title")));
        t.setEntityName(String.valueOf(b.getOrDefault("entityName", u.getEmail())));
        t.setCategory(String.valueOf(b.getOrDefault("category", "General")));
        t.setProcurementType(String.valueOf(b.getOrDefault("procurementType", "GOODS")));
        t.setRegion(String.valueOf(b.getOrDefault("region", "Addis Ababa")));
        t.setEstimatedBudgetEtb(new BigDecimal(String.valueOf(b.get("estimatedBudgetEtb"))));
        t.setBidSecurityEtb(new BigDecimal(String.valueOf(b.getOrDefault("bidSecurityEtb", "0"))));
        t.setTechnicalWeight(tw); t.setFinancialWeight(fw);
        t.setDescription(String.valueOf(b.get("description")));
        String dl = String.valueOf(b.get("deadline"));
        t.setDeadline(dl.length() == 10 ? LocalDate.parse(dl).atTime(23, 59) : LocalDateTime.parse(dl));
        t.setSealed(true); t.setStatus("PUBLISHED");
        t = tenderRepo.save(t);
        platform.audit(au.email(), au.role(), "TENDER_PUBLISHED", "TENDER", t.getId(), t.getRefCode());
        return tenderDto(t);
    }

    @DeleteMapping("/tenders/{id}")
    public Map<String, Object> deleteTender(@PathVariable Long id, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        tenderRepo.deleteById(id);
        platform.audit(au.email(), au.role(), "TENDER_DELETED", "TENDER", id, "Removed");
        return Map.of("deleted", true);
    }

    @PostMapping("/bids")
    @SuppressWarnings("unchecked")
    public Map<String, Object> submitSealedBid(@RequestBody Map<String, Object> b, Authentication auth) throws Exception {
        AuthUser au = (AuthUser) auth.getPrincipal();
        Long tenderId = Long.valueOf(String.valueOf(b.get("tenderId")));
        Tender t = tenderRepo.findById(tenderId).orElseThrow();
        if (!"PUBLISHED".equals(t.getStatus()) || !t.isSealed()) throw new ApiException(HttpStatus.BAD_REQUEST, "Tender is not open for bidding.");
        if (t.getDeadline().isBefore(LocalDateTime.now())) throw new ApiException(HttpStatus.BAD_REQUEST, "Submission deadline has passed.");

        BigDecimal amt = new BigDecimal(String.valueOf(b.get("amountEtb")));
        String prop = String.valueOf(b.get("proposal"));
        int days = Integer.parseInt(String.valueOf(b.getOrDefault("deliveryDays", "90")));
        String json = om.writeValueAsString(Map.of("amount", amt.toPlainString(), "proposal", prop, "deliveryDays", days));
        CryptoService.SealedBid sb = crypto.sealBid(tenderId, json);
        User u = userRepo.findById(au.id()).orElseThrow();

        Bid bid = bidRepo.findByTenderIdAndBidderId(tenderId, au.id()).orElseGet(() -> {
            Bid nb = new Bid();
            nb.setReceiptCode("BID-" + LocalDate.now().getYear() + "-" + (1000 + new Random().nextInt(8999)));
            nb.setTender(t); nb.setBidder(u); nb.setBidderName(u.getEmail());
            return nb;
        });
        bid.setSealedCiphertext(sb.ciphertext()); bid.setSealedIv(sb.iv()); bid.setSealedTag(sb.tag());
        bid.setBidHash(sb.hash()); bid.setOpened(false); bid.setStatus("SEALED");
        bid = bidRepo.save(bid);
        platform.notifyUser(t.getCreatedBy().getId(), "New Sealed Bid", "Encrypted bid " + bid.getReceiptCode() + " deposited for " + t.getRefCode());
        platform.audit(au.email(), au.role(), "SEALED_BID_SUBMITTED", "BID", bid.getId(), bid.getReceiptCode());
        return Map.of("receiptCode", bid.getReceiptCode(), "bidHash", sb.hash(), "cipher", "AES-256-GCM", "status", "SEALED");
    }

    @GetMapping("/bids/mine")
    public List<Map<String, Object>> myBids(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        return bidRepo.findByBidderIdOrderBySubmittedAtDesc(au.id()).stream().map(b -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", b.getId()); m.put("receiptCode", b.getReceiptCode());
            m.put("tenderId", b.getTender().getId()); m.put("tenderRef", b.getTender().getRefCode());
            m.put("tenderTitle", b.getTender().getTitle()); m.put("bidHash", b.getBidHash());
            m.put("opened", b.isOpened()); m.put("integrityVerified", b.getIntegrityVerified());
            m.put("amountEtb", b.isOpened() ? b.getFinancialAmountEtb() : null);
            m.put("combinedScore", b.getCombinedScore()); m.put("rankPosition", b.getRankPosition());
            m.put("status", b.getStatus()); m.put("tenderSealed", b.getTender().isSealed());
            return m;
        }).toList();
    }

    @PostMapping("/bids/{id}/withdraw")
    public Map<String, Object> withdrawBid(@PathVariable Long id, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        Bid b = bidRepo.findById(id).orElseThrow();
        if (!b.getBidder().getId().equals(au.id())) throw new ApiException(HttpStatus.FORBIDDEN, "Not your bid.");
        if (!b.getTender().isSealed()) throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot withdraw after opening.");
        b.setStatus("WITHDRAWN"); bidRepo.save(b);
        return Map.of("status", "WITHDRAWN");
    }

    @GetMapping("/tenders/{id}/bids")
    public Map<String, Object> tenderBids(@PathVariable Long id, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        if (!au.isAny("PROCUREMENT_OFFICER", "EVALUATION_COMMITTEE", "SUPER_ADMIN")) {
            hub.reportIncident("Unauthorized bid vault access", "HIGH", au.email(), null, "Tender #" + id, "SYSTEM");
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to inspect tender vault.");
        }
        Tender t = tenderRepo.findById(id).orElseThrow();
        List<Map<String, Object>> bids = bidRepo.findByTenderIdOrderBySubmittedAtAsc(id).stream()
                .filter(b -> !"WITHDRAWN".equals(b.getStatus()))
                .map(b -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", b.getId()); m.put("receiptCode", b.getReceiptCode());
                    m.put("bidderName", t.isSealed() ? "[CONFIDENTIAL]" : b.getBidderName()); m.put("bidHash", b.getBidHash());
                    m.put("status", b.getStatus()); m.put("opened", b.isOpened());
                    if (!t.isSealed()) {
                        m.put("integrityVerified", b.getIntegrityVerified());
                        m.put("financialAmountEtb", b.getFinancialAmountEtb());
                        m.put("technicalProposal", b.getTechnicalProposal());
                        m.put("deliveryDays", b.getDeliveryDays());
                        m.put("technicalScore", b.getTechnicalScore());
                        m.put("financialScore", b.getFinancialScore());
                        m.put("combinedScore", b.getCombinedScore());
                        m.put("rankPosition", b.getRankPosition());
                    }
                    return m;
                }).toList();
        return Map.of("tender", tenderDto(t), "bids", bids);
    }

    @PostMapping("/tenders/{id}/open")
    @SuppressWarnings("unchecked")
    public Map<String, Object> openBids(@PathVariable Long id, Authentication auth) throws Exception {
        AuthUser au = (AuthUser) auth.getPrincipal();
        if (!au.isAny("PROCUREMENT_OFFICER", "SUPER_ADMIN"))
            throw new ApiException(HttpStatus.FORBIDDEN, "Only Procurement Officers can unseal bids.");
        Tender t = tenderRepo.findById(id).orElseThrow();
        if (!t.isSealed()) throw new ApiException(HttpStatus.BAD_REQUEST, "Bids are already opened.");
        if (t.getDeadline().isAfter(LocalDateTime.now())) throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot open sealed bids before the submission deadline.");

        List<Bid> bids = bidRepo.findByTenderIdOrderBySubmittedAtAsc(id);
        int verified = 0;
        for (Bid b : bids) {
            if ("WITHDRAWN".equals(b.getStatus())) continue;
            String json = crypto.unsealBid(id, b.getSealedCiphertext(), b.getSealedIv(), b.getSealedTag());
            boolean ok = crypto.sha256(json).equals(b.getBidHash());
            Map<String, Object> data = om.readValue(json, Map.class);
            b.setOpened(true); b.setIntegrityVerified(ok);
            b.setFinancialAmountEtb(new BigDecimal(String.valueOf(data.get("amount"))));
            b.setTechnicalProposal(String.valueOf(data.get("proposal")));
            b.setDeliveryDays(((Number) data.get("deliveryDays")).intValue());
            b.setStatus("OPENED"); bidRepo.save(b);
            if (ok) verified++;
            platform.notifyUser(b.getBidder().getId(), "Bid Opened", "Your bid " + b.getReceiptCode() + " was opened. SHA-256 integrity: " + (ok ? "VERIFIED" : "CHECK"));
        }
        t.setSealed(false); t.setStatus("UNDER_EVALUATION"); tenderRepo.save(t);
        platform.audit(au.email(), au.role(), "BIDS_UNSEALED", "TENDER", id, verified + "/" + bids.size() + " SHA-256 verified");
        return Map.of("opened", bids.size(), "verified", verified);
    }

    @PostMapping("/bids/{bidId}/evaluate")
    public Map<String, Object> evaluateBid(@PathVariable Long bidId, @RequestBody Map<String, Object> b, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        if (!au.isAny("EVALUATION_COMMITTEE", "PROCUREMENT_OFFICER", "SUPER_ADMIN"))
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to evaluate bids.");
        Bid bid = bidRepo.findById(bidId).orElseThrow();
        if (!bid.isOpened()) throw new ApiException(HttpStatus.BAD_REQUEST, "Bids must be unsealed before evaluation.");
        BigDecimal tech = new BigDecimal(String.valueOf(b.get("technicalScore")));
        if (tech.compareTo(BigDecimal.ZERO) < 0 || tech.compareTo(BigDecimal.valueOf(100)) > 0)
            throw new ApiException(HttpStatus.BAD_REQUEST, "Score must be between 0 and 100.");

        User evaluator = userRepo.findById(au.id()).orElseThrow();
        BidEvaluation ev = evalRepo.findByBidIdAndEvaluatorId(bidId, au.id()).orElseGet(() -> {
            BidEvaluation ne = new BidEvaluation(); ne.setBid(bid); ne.setEvaluator(evaluator); return ne;
        });
        ev.setTechnicalScore(tech); ev.setComments(String.valueOf(b.getOrDefault("comments", ""))); ev.setApproved(true);
        evalRepo.save(ev);

        Tender t = bid.getTender();
        List<Bid> active = bidRepo.findByTenderIdOrderBySubmittedAtAsc(t.getId()).stream()
                .filter(x -> !"WITHDRAWN".equals(x.getStatus()) && x.getFinancialAmountEtb() != null).toList();
        BigDecimal lowest = active.stream().map(Bid::getFinancialAmountEtb).min(BigDecimal::compareTo).orElse(BigDecimal.ONE);
        for (Bid x : active) {
            double avgTech = evalRepo.findByBidId(x.getId()).stream().mapToDouble(e -> e.getTechnicalScore().doubleValue()).average().orElse(0);
            double fin = lowest.doubleValue() / x.getFinancialAmountEtb().doubleValue() * 100.0;
            double comb = avgTech * t.getTechnicalWeight() / 100.0 + fin * t.getFinancialWeight() / 100.0;
            x.setTechnicalScore(BigDecimal.valueOf(avgTech).setScale(2, RoundingMode.HALF_UP));
            x.setFinancialScore(BigDecimal.valueOf(fin).setScale(2, RoundingMode.HALF_UP));
            x.setCombinedScore(BigDecimal.valueOf(comb).setScale(2, RoundingMode.HALF_UP));
            x.setStatus("EVALUATED");
        }
        List<Bid> sorted = new ArrayList<>(active);
        sorted.sort((x, y) -> y.getCombinedScore().compareTo(x.getCombinedScore()));
        for (int i = 0; i < sorted.size(); i++) { sorted.get(i).setRankPosition(i + 1); bidRepo.save(sorted.get(i)); }
        t.setStatus("EVALUATED"); tenderRepo.save(t);
        platform.audit(au.email(), au.role(), "BID_EVALUATED", "BID", bidId, "Tech=" + tech);
        return Map.of("ok", true, "rankUpdated", true);
    }

    @PostMapping("/tenders/{id}/award")
    public Map<String, Object> award(@PathVariable Long id, @RequestBody Map<String, Object> b, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        if (!au.isAny("PROCUREMENT_OFFICER", "SUPER_ADMIN"))
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to issue award.");
        Tender t = tenderRepo.findById(id).orElseThrow();
        Bid win = bidRepo.findById(Long.valueOf(String.valueOf(b.get("bidId")))).orElseThrow();
        String ref = "AWD-" + t.getRefCode();
        String letter = "OFFICIAL LETTER OF BID ACCEPTANCE & AWARD\n\nRef: " + ref + "\nTender: " + t.getRefCode() + " — " + t.getTitle() +
                "\nWinner: " + win.getBidderName() + "\nAccepted Amount: ETB " + win.getFinancialAmountEtb() +
                "\n\nJustification: " + b.getOrDefault("justification", "Highest combined weighted evaluation score.");
        BidAward awd = new BidAward();
        awd.setAwardRef(ref); awd.setTender(t); awd.setBid(win); awd.setWinner(win.getBidder());
        awd.setAwardedAmountEtb(win.getFinancialAmountEtb());
        awd.setJustification(String.valueOf(b.getOrDefault("justification", "Best value")));
        awd.setAwardLetter(letter); awd.setAwardHash(crypto.sha256(letter));
        awardRepo.save(awd);

        for (Bid x : bidRepo.findByTenderIdOrderBySubmittedAtAsc(id)) {
            if ("WITHDRAWN".equals(x.getStatus())) continue;
            x.setStatus(x.getId().equals(win.getId()) ? "AWARDED" : "NOT_SELECTED");
            bidRepo.save(x);
            platform.notifyUser(x.getBidder().getId(), x.getId().equals(win.getId()) ? "Tender Awarded!" : "Award Notice Published",
                    x.getId().equals(win.getId()) ? "Congratulations! Your bid for " + t.getRefCode() + " won." : "Evaluation concluded for " + t.getRefCode() + ".");
        }
        t.setStatus("AWARDED"); tenderRepo.save(t);
        platform.audit(au.email(), au.role(), "TENDER_AWARDED", "TENDER", id, ref);
        return Map.of("awardRef", ref, "hash", awd.getAwardHash());
    }

    private Map<String, Object> tenderDto(Tender t) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", t.getId()); m.put("refCode", t.getRefCode()); m.put("title", t.getTitle());
        m.put("entityName", t.getEntityName()); m.put("category", t.getCategory());
        m.put("procurementType", t.getProcurementType()); m.put("region", t.getRegion());
        m.put("estimatedBudgetEtb", t.getEstimatedBudgetEtb()); m.put("bidSecurityEtb", t.getBidSecurityEtb());
        m.put("technicalWeight", t.getTechnicalWeight()); m.put("financialWeight", t.getFinancialWeight());
        m.put("description", t.getDescription()); m.put("deadline", t.getDeadline().toString());
        m.put("sealed", t.isSealed()); m.put("status", t.getStatus());
        m.put("bidsCount", bidRepo.countByTenderIdAndStatusNot(t.getId(), "WITHDRAWN"));
        return m;
    }
}
