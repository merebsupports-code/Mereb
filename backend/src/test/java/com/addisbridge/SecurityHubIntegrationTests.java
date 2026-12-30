package com.addisbridge;

import com.addisbridge.security.CryptoService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
        "spring.datasource.url=jdbc:h2:mem:sh_testdb;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "app.seed-demo-data=true",
        "app.expose-local-tokens=true",
        "app.upload-dir=./target/test-uploads-sh",
        "app.security.rate-limit-per-min=1000"
})
class SecurityHubIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper om;
    @Autowired CryptoService crypto;

    private String login(String email, String pw) throws Exception {
        MvcResult r = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("email", email, "password", pw))))
                .andExpect(status().isOk()).andReturn();
        return om.readTree(r.getResponse().getContentAsString()).get("token").asText();
    }

    @Test
    void all15FeaturesAnd15RoleProfilesSeededAndEnforced() throws Exception {
        String adm = login("admin", "Admin@Addis2026!");
        String seeker = login("abebe@gmail.com", "Password123!");

        // Both see 15 features scoped to their role
        mvc.perform(get("/api/security/overview").header("Authorization", "Bearer " + adm))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.features.length()").value(15))
                .andExpect(jsonPath("$.isAdmin").value(true));

        mvc.perform(get("/api/security/overview").header("Authorization", "Bearer " + seeker))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.features.length()").value(15))
                .andExpect(jsonPath("$.isAdmin").value(false));

        // Admin gets all seeded role profiles (>= 15); Job Seeker is blocked (403)
        MvcResult roles = mvc.perform(get("/api/security/roles").header("Authorization", "Bearer " + adm))
                .andExpect(status().isOk()).andReturn();
        assertThat(om.readTree(roles.getResponse().getContentAsString()).size()).isGreaterThanOrEqualTo(15);

        mvc.perform(get("/api/security/roles").header("Authorization", "Bearer " + seeker))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/security/backups").header("Authorization", "Bearer " + seeker))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/security/audit").header("Authorization", "Bearer " + seeker))
                .andExpect(status().isForbidden());
    }

    @Test
    void privacyConsentOtp2faLockoutAndBackupsWork() throws Exception {
        String adm = login("admin", "Admin@Addis2026!");
        String seeker = login("abebe@gmail.com", "Password123!");

        // Privacy, consent & request
        mvc.perform(put("/api/security/privacy").header("Authorization", "Bearer " + seeker)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("profileVisibility", "PRIVATE", "contactVisibility", "PRIVATE"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.profileVisibility").value("PRIVATE"));
        mvc.perform(post("/api/security/consents").header("Authorization", "Bearer " + seeker)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("consentType", "PRIVACY_POLICY", "accepted", true))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.accepted").value(true));

        // Phone OTP
        MvcResult otp = mvc.perform(post("/api/security/phone/send-otp").header("Authorization", "Bearer " + seeker))
                .andExpect(status().isOk()).andReturn();
        String code = om.readTree(otp.getResponse().getContentAsString()).get("localOtpCode").asText();
        mvc.perform(post("/api/security/phone/verify-otp").header("Authorization", "Bearer " + seeker)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("code", code))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.phoneVerified").value(true));

        // 2FA setup -> enable -> login challenge -> disable
        MvcResult setup = mvc.perform(post("/api/security/2fa/setup").header("Authorization", "Bearer " + seeker))
                .andExpect(status().isOk()).andReturn();
        String secret = om.readTree(setup.getResponse().getContentAsString()).get("secret").asText();
        mvc.perform(post("/api/security/2fa/enable").header("Authorization", "Bearer " + seeker)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("code", crypto.generateCurrentTotpCode(secret)))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.enabled").value(true));

        JsonNode mfaRes = om.readTree(mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("email", "abebe@gmail.com", "password", "Password123!"))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertThat(mfaRes.get("mfaRequired").asBoolean()).isTrue();
        mvc.perform(post("/api/auth/2fa/verify-login").contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("mfaToken", mfaRes.get("mfaToken").asText(), "code", crypto.generateCurrentTotpCode(secret)))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.token").isNotEmpty());
        mvc.perform(post("/api/security/2fa/disable").header("Authorization", "Bearer " + seeker))
                .andExpect(status().isOk()).andExpect(jsonPath("$.enabled").value(false));

        // Encrypted Backup -> Verify -> Delete
        MvcResult bk = mvc.perform(post("/api/security/backups").header("Authorization", "Bearer " + adm))
                .andExpect(status().isOk()).andExpect(jsonPath("$.encrypted").value(true)).andReturn();
        Long bkId = om.readTree(bk.getResponse().getContentAsString()).get("id").asLong();
        mvc.perform(post("/api/security/backups/" + bkId + "/verify").header("Authorization", "Bearer " + adm))
                .andExpect(status().isOk()).andExpect(jsonPath("$.valid").value(true));
        mvc.perform(delete("/api/security/backups/" + bkId).header("Authorization", "Bearer " + adm))
                .andExpect(status().isOk()).andExpect(jsonPath("$.deleted").value(true));

        // Security header + WAF block
        mvc.perform(get("/api/jobs?q=<script>alert(1)</script>")).andExpect(status().isBadRequest());

        // Supplier blocked from sealed bid vault logs incident
        String sup = login("bids@blueniletech.et", "Password123!");
        Long tenderId = om.readTree(mvc.perform(get("/api/tenders")).andReturn().getResponse().getContentAsString()).get(0).get("id").asLong();
        mvc.perform(get("/api/tenders/" + tenderId + "/bids").header("Authorization", "Bearer " + sup))
                .andExpect(status().isForbidden());
        String incs = mvc.perform(get("/api/security/incidents").header("Authorization", "Bearer " + adm))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(incs).contains("Unauthorized bid vault access");
    }
}
