package com.addisbridge;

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
        "spring.datasource.url=jdbc:h2:mem:cloud_key_testdb;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "app.seed-demo-data=true",
        "app.upload-dir=./target/test-uploads-ck"
})
class CloudApiKeyIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper om;

    private String login(String email, String pw) throws Exception {
        MvcResult r = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("email", email, "password", pw))))
                .andExpect(status().isOk()).andReturn();
        return om.readTree(r.getResponse().getContentAsString()).get("token").asText();
    }

    @Test
    void generateScopePauseAndRevokeCloudApiKey() throws Exception {
        String adm = login("admin", "Admin@Addis2026!");
        String seeker = login("abebe@gmail.com", "Password123!");

        // Non-admin cannot generate keys
        mvc.perform(post("/api/admin/cloud-keys").header("Authorization", "Bearer " + seeker)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("projectName", "Bad Site"))))
                .andExpect(status().isForbidden());

        // Generate READ-only key
        MvcResult gen = mvc.perform(post("/api/admin/cloud-keys").header("Authorization", "Bearer " + adm)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("projectName", "School Portal", "scopes", "READ", "allowedCategories", "DOCUMENTS"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.apiKey").isNotEmpty())
                .andReturn();
        JsonNode json = om.readTree(gen.getResponse().getContentAsString());
        Long id = json.get("id").asLong();
        String rawKey = json.get("apiKey").asText();
        assertThat(rawKey).startsWith("mc_live_");

        // READ works on /api/storage/**
        mvc.perform(get("/api/storage/config").header("X-API-Key", rawKey)).andExpect(status().isOk());
        mvc.perform(get("/api/storage/files").header("X-API-Key", rawKey)).andExpect(status().isOk());

        // WRITE/DELETE blocked by scope
        mvc.perform(delete("/api/storage/files/999").header("X-API-Key", rawKey)).andExpect(status().isForbidden());

        // Key CANNOT access /api/admin/** routes
        mvc.perform(get("/api/admin/users").header("X-API-Key", rawKey)).andExpect(status().isUnauthorized());

        // Pause blocks access immediately
        mvc.perform(patch("/api/admin/cloud-keys/" + id + "/toggle").header("Authorization", "Bearer " + adm))
                .andExpect(status().isOk()).andExpect(jsonPath("$.active").value(false));
        mvc.perform(get("/api/storage/files").header("X-API-Key", rawKey)).andExpect(status().isUnauthorized());

        // Revoke removes key
        mvc.perform(delete("/api/admin/cloud-keys/" + id).header("Authorization", "Bearer " + adm))
                .andExpect(status().isOk()).andExpect(jsonPath("$.deleted").value(true));
    }
}
