package com.addisbridge;

import com.addisbridge.security.CryptoService;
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
        "spring.datasource.url=jdbc:h2:mem:testdb;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "app.seed-demo-data=true",
        "app.expose-local-tokens=true",
        "app.upload-dir=./target/test-uploads"
})
class JobEBiddingIntegrationTests {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper om;
    @Autowired CryptoService crypto;

    private String login(String email, String pw) throws Exception {
        MvcResult r = mvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(om.writeValueAsString(Map.of("email", email, "password", pw))))
                .andExpect(status().isOk()).andReturn();
        return String.valueOf(om.readValue(r.getResponse().getContentAsString(), Map.class).get("token"));
    }

    @Test
    void publicApisWork() throws Exception {
        mvc.perform(get("/api/public/health")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("UP"));
        mvc.perform(get("/api/public/stats")).andExpect(status().isOk()).andExpect(jsonPath("$.openJobs").isNumber());
        mvc.perform(get("/api/jobs")).andExpect(status().isOk());
        mvc.perform(get("/api/tenders")).andExpect(status().isOk());
    }

    @Test
    void rbacEnforcedAcrossRoles() throws Exception {
        mvc.perform(get("/api/admin/users")).andExpect(status().isUnauthorized());
        String seekerTok = login("abebe@gmail.com", "Password123!");
        mvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + seekerTok)).andExpect(status().isForbidden());
        mvc.perform(post("/api/tenders").header("Authorization", "Bearer " + seekerTok)
                .contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isForbidden());
    }

    @Test
    void registerChangePasswordAndForgotResetFlow() throws Exception {
        String email = "junit_" + System.currentTimeMillis() + "@test.et";
        MvcResult reg = mvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(om.writeValueAsString(Map.of("fullName", "Test User", "email", email, "password", "Start123!", "role", "JOB_SEEKER"))))
                .andExpect(status().isOk()).andReturn();
        String tok = String.valueOf(om.readValue(reg.getResponse().getContentAsString(), Map.class).get("token"));

        mvc.perform(put("/api/auth/change-password").header("Authorization", "Bearer " + tok)
                .contentType(MediaType.APPLICATION_JSON)
                .content(om.writeValueAsString(Map.of("currentPassword", "Wrong!", "newPassword", "Next456!"))))
                .andExpect(status().isBadRequest());

        mvc.perform(put("/api/auth/change-password").header("Authorization", "Bearer " + tok)
                .contentType(MediaType.APPLICATION_JSON)
                .content(om.writeValueAsString(Map.of("currentPassword", "Start123!", "newPassword", "Next456!"))))
                .andExpect(status().isOk());

        MvcResult fp = mvc.perform(post("/api/auth/forgot-password").contentType(MediaType.APPLICATION_JSON)
                .content(om.writeValueAsString(Map.of("email", email)))).andExpect(status().isOk()).andReturn();
        String code = String.valueOf(om.readValue(fp.getResponse().getContentAsString(), Map.class).get("localResetCode"));

        mvc.perform(post("/api/auth/reset-password").contentType(MediaType.APPLICATION_JSON)
                .content(om.writeValueAsString(Map.of("email", email, "code", code, "newPassword", "Final789!"))))
                .andExpect(status().isOk());
        login(email, "Final789!");
    }

    @Test
    void sealedBidEncryptionAndAuditChainWork() throws Exception {
        CryptoService.SealedBid sb = crypto.sealBid(99L, "{\"amount\":\"1000000\"}");
        String plain = crypto.unsealBid(99L, sb.ciphertext(), sb.iv(), sb.tag());
        assertThat(crypto.sha256(plain)).isEqualTo(sb.hash());

        String adm = login("admin", "Admin@Addis2026!");
        mvc.perform(get("/api/admin/audit-logs/verify").header("Authorization", "Bearer " + adm))
                .andExpect(status().isOk()).andExpect(jsonPath("$.valid").value(true));
    }

    @Test
    void pdfAndExcelReportsStreamProperly() throws Exception {
        String adm = login("sysadmin", "SysAdmin@Addis2026!");
        // Reject old generic Password123! for admin accounts
        mvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(om.writeValueAsString(Map.of("email", "superadmin@addisbridge.et", "password", "Password123!"))))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(om.writeValueAsString(Map.of("email", "admin", "password", "Admin@Addis2026!"))))
                .andExpect(status().isOk());
        MvcResult pdf = mvc.perform(get("/api/reports/jobs/pdf").header("Authorization", "Bearer " + adm))
                .andExpect(status().isOk()).andReturn();
        assertThat(new String(pdf.getResponse().getContentAsByteArray(), 0, 5)).isEqualTo("%PDF-");

        MvcResult xls = mvc.perform(get("/api/reports/tenders/excel").header("Authorization", "Bearer " + adm))
                .andExpect(status().isOk()).andReturn();
        assertThat(xls.getResponse().getContentAsString()).contains("<Workbook");

        MvcResult cx = mvc.perform(get("/api/reports/contracts/excel").header("Authorization", "Bearer " + adm))
                .andExpect(status().isOk()).andReturn();
        assertThat(cx.getResponse().getContentAsString()).contains("Contracts");

        mvc.perform(get("/favicon.ico")).andExpect(status().isNotFound());
        mvc.perform(get("/api/reports/jobs/pdf?token=" + adm)).andExpect(status().isUnauthorized());
    }

    @Test
    void profilePhotoUploadServeAndDeleteWork() throws Exception {
        String tok = login("abebe@gmail.com", "Password123!");
        byte[] tinyPng = java.util.Base64.getDecoder().decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==");
        var img = new org.springframework.mock.web.MockMultipartFile("photo", "avatar.png", "image/png", tinyPng);
        MvcResult up = mvc.perform(multipart("/api/auth/profile/photo").file(img).header("Authorization", "Bearer " + tok))
                .andExpect(status().isOk()).andExpect(jsonPath("$.photoUrl").isNotEmpty()).andReturn();
        String photoUrl = String.valueOf(om.readValue(up.getResponse().getContentAsString(), Map.class).get("photoUrl"));
        String pathOnly = photoUrl.split("\\?")[0];
        mvc.perform(get(pathOnly)).andExpect(status().isOk()).andExpect(content().contentType(MediaType.IMAGE_PNG));

        var bad = new org.springframework.mock.web.MockMultipartFile("photo", "bad.txt", "text/plain", "nope".getBytes());
        mvc.perform(multipart("/api/auth/profile/photo").file(bad).header("Authorization", "Bearer " + tok))
                .andExpect(status().isBadRequest());

        mvc.perform(delete("/api/auth/profile/photo").header("Authorization", "Bearer " + tok))
                .andExpect(status().isOk()).andExpect(jsonPath("$.photoUrl").value(""));
        mvc.perform(get(pathOnly)).andExpect(status().isNotFound());
    }
}
