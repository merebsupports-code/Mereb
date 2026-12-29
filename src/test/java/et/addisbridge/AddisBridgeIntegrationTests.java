package et.addisbridge;

import com.fasterxml.jackson.databind.ObjectMapper;
import et.addisbridge.security.BidSealCryptoService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:testdb;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "app.seed-demo-data=true",
        "app.upload-dir=./target/test-uploads",
        "app.backup-dir=./target/test-backups"
})
class AddisBridgeIntegrationTests {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper om;
    @Autowired BidSealCryptoService crypto;

    private String loginAs(String email, String password) throws Exception {
        MvcResult res = mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("email", email, "password", password))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andReturn();
        Map<?, ?> body = om.readValue(res.getResponse().getContentAsString(), Map.class);
        return String.valueOf(body.get("token"));
    }

    @Test
    void publicHealthAndCatalogEndpointsWork() throws Exception {
        mvc.perform(get("/api/public/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.currency").value("ETB"));

        mvc.perform(get("/api/public/stats"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.openJobs").isNumber())
                .andExpect(jsonPath("$.openTenders").isNumber());

        mvc.perform(get("/api/jobs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items").isArray());

        mvc.perform(get("/api/tenders"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items").isArray());
    }

    @Test
    void authenticationAndRbacAreEnforced() throws Exception {
        // Unauthenticated admin endpoint must return 401
        mvc.perform(get("/api/admin/users"))
                .andExpect(status().isUnauthorized());

        // Job seeker cannot access admin endpoints (403)
        String seekerToken = loginAs("abebe.kebede@gmail.com", "Password123!");
        mvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + seekerToken))
                .andExpect(status().isForbidden());

        // Job seeker cannot create a tender (403)
        mvc.perform(post("/api/tenders")
                        .header("Authorization", "Bearer " + seekerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden());

        // Invalid credentials rejected (401)
        mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("email", "admin@addisbridge.et", "password", "wrongpass"))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void sealedBidCryptoVaultConcealsPricesBeforeOpening() {
        String nonce = crypto.generateNonceHex();
        String payload = "{\"financialAmountEtb\":\"15250000.00\",\"technicalProposal\":\"Full compliance\"}";
        BidSealCryptoService.SealedPayload sealed = crypto.seal(42L, nonce, payload);

        assertThat(sealed.ciphertextB64()).isNotEqualTo(payload);
        assertThat(sealed.commitmentHashHex()).hasSize(64);

        String decrypted = crypto.unseal(42L, nonce, sealed.ciphertextB64(), sealed.ivB64(), sealed.authTagB64());
        assertThat(decrypted).isEqualTo(payload);
        assertThat(crypto.verifyHash(decrypted, sealed.commitmentHashHex())).isTrue();
        assertThat(crypto.verifyHash(decrypted + " ", sealed.commitmentHashHex())).isFalse();
    }

    @Test
    void adminAuditHashChainIsValid() throws Exception {
        String adminToken = loginAs("admin@addisbridge.et", "Password123!");
        mvc.perform(get("/api/admin/audit-logs/verify")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(true))
                .andExpect(jsonPath("$.checkedEntries").isNumber());
    }

    @Test
    void sealedTenderBidsAreRedactedBeforeUnseal() throws Exception {
        String procToken = loginAs("procurement@aacra.gov.et", "Password123!");
        // Find seeded CLOSED sealed tender (TND-2026-10022)
        MvcResult listRes = mvc.perform(get("/api/tenders?q=TND-2026-10022"))
                .andExpect(status().isOk()).andReturn();
        Map<?, ?> listBody = om.readValue(listRes.getResponse().getContentAsString(), Map.class);
        var items = (java.util.List<Map<String, Object>>) listBody.get("items");
        assertThat(items).isNotEmpty();
        long closedTenderId = ((Number) items.getFirst().get("id")).longValue();

        // While sealed, financial_amount_etb MUST NOT be returned!
        MvcResult vaultRes = mvc.perform(get("/api/tenders/" + closedTenderId + "/bids")
                        .header("Authorization", "Bearer " + procToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tender.is_sealed").value(true))
                .andReturn();
        String json = vaultRes.getResponse().getContentAsString();
        assertThat(json).doesNotContain("61850000");
        assertThat(json).doesNotContain("financial_amount_etb");
    }

    @Test
    void supplierCanSubmitEncryptedSealedBidToOpenTender() throws Exception {
        String supToken = loginAs("bids@blue-nile-tech.et", "Password123!");
        MvcResult listRes = mvc.perform(get("/api/tenders?q=TND-2026-10066"))
                .andExpect(status().isOk()).andReturn();
        Map<?, ?> listBody = om.readValue(listRes.getResponse().getContentAsString(), Map.class);
        var items = (java.util.List<Map<String, Object>>) listBody.get("items");
        long openTenderId = ((Number) items.getFirst().get("id")).longValue();

        mvc.perform(post("/api/bids")
                        .header("Authorization", "Bearer " + supToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of(
                                "tenderId", openTenderId,
                                "financialAmountEtb", 6250000.00,
                                "technicalProposal", "Senior hydrology and supervision team with ISO QA plan.",
                                "deliveryTimelineDays", 120,
                                "validityDays", 90,
                                "bidSecurityRef", "CPO-CBE-2026-TEST"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cipherAlgorithm").value("AES-256-GCM"))
                .andExpect(jsonPath("$.bidHashSha256").isNotEmpty())
                .andExpect(jsonPath("$.status").value("SEALED_SUBMITTED"));
    }

    @Test
    void csvExportWorksAndRejectsUnauthenticated() throws Exception {
        mvc.perform(get("/api/analytics/reports/export?type=jobs"))
                .andExpect(status().isUnauthorized());

        String adminToken = loginAs("admin@addisbridge.et", "Password123!");
        mvc.perform(get("/api/analytics/reports/export?type=jobs")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith("text/csv"));
    }
}
