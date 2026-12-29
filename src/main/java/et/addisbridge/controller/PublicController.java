package et.addisbridge.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/public")
@Tag(name = "Public", description = "Public platform statistics, categories, FX rates, and health checks")
public class PublicController {
    private final JdbcTemplate jdbc;

    public PublicController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping("/health")
    @Operation(summary = "Health check endpoint")
    public Map<String, Object> health() {
        Integer one = jdbc.queryForObject("SELECT 1", Integer.class);
        return Map.of(
                "status", one != null && one == 1 ? "UP" : "DEGRADED",
                "service", "AddisBridge Platform",
                "database", "CONNECTED",
                "currency", "ETB",
                "timestamp", Instant.now().toString()
        );
    }

    @GetMapping("/stats")
    @Operation(summary = "Public landing page KPIs")
    public Map<String, Object> stats() {
        Long openJobs = jdbc.queryForObject("SELECT COUNT(*) FROM jobs WHERE status = 'PUBLISHED'", Long.class);
        Long openTenders = jdbc.queryForObject("SELECT COUNT(*) FROM tenders WHERE status = 'PUBLISHED'", Long.class);
        Long verifiedOrgs = jdbc.queryForObject(
                "SELECT COUNT(*) FROM users WHERE role IN ('EMPLOYER','RECRUITMENT_AGENCY','PROCUREMENT_ENTITY','SUPPLIER') AND verification_status = 'VERIFIED' AND is_active = TRUE",
                Long.class);
        Long sealedBids = jdbc.queryForObject("SELECT COUNT(*) FROM bids", Long.class);
        Long hiredCount = jdbc.queryForObject("SELECT COUNT(*) FROM employment_contracts", Long.class);
        BigDecimal totalTenderVolume = jdbc.queryForObject(
                "SELECT COALESCE(SUM(estimated_budget_etb), 0) FROM tenders WHERE status IN ('PUBLISHED','CLOSED','UNDER_EVALUATION','EVALUATED','AWARDED')",
                BigDecimal.class);
        Long awardedCount = jdbc.queryForObject("SELECT COUNT(*) FROM bid_awards", Long.class);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("openJobs", openJobs);
        res.put("openTenders", openTenders);
        res.put("verifiedOrganizations", verifiedOrgs);
        res.put("totalBidsSubmitted", sealedBids);
        res.put("activeContracts", hiredCount);
        res.put("awardedTenders", awardedCount);
        res.put("tenderVolumeEtb", totalTenderVolume);
        return res;
    }

    @GetMapping("/categories")
    @Operation(summary = "List active job and tender categories")
    public Map<String, Object> categories() {
        List<Map<String, Object>> jobCats = jdbc.queryForList(
                "SELECT id, name, slug, description FROM categories WHERE kind = 'JOB' AND is_active = TRUE ORDER BY name");
        List<Map<String, Object>> tenderCats = jdbc.queryForList(
                "SELECT id, name, slug, description FROM categories WHERE kind = 'TENDER' AND is_active = TRUE ORDER BY name");
        return Map.of("jobCategories", jobCats, "tenderCategories", tenderCats);
    }

    @GetMapping("/settings")
    @Operation(summary = "Public currency and platform configuration")
    public Map<String, Object> settings() {
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT setting_key, setting_value FROM platform_settings WHERE category IN ('CURRENCY', 'GENERAL')");
        Map<String, String> map = new LinkedHashMap<>();
        for (Map<String, Object> r : rows) {
            map.put(String.valueOf(r.get("setting_key")), String.valueOf(r.get("setting_value")));
        }
        return Map.of(
                "defaultCurrency", map.getOrDefault("default_currency", "ETB"),
                "platformName", map.getOrDefault("platform_name", "AddisBridge"),
                "fxRates", Map.of(
                        "ETB", 1.0,
                        "USD", Double.parseDouble(map.getOrDefault("fx_etb_to_usd", "0.0079")),
                        "EUR", Double.parseDouble(map.getOrDefault("fx_etb_to_eur", "0.0073"))
                )
        );
    }
}
