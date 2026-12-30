package com.addisbridge;

import com.addisbridge.entity.*;
import com.addisbridge.repository.*;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.io.IOException;
import java.io.OutputStream;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:tg_storage_testdb;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "app.seed-demo-data=true",
        "app.upload-dir=./target/test-uploads-tg",
        "mereb.cloud.url=",
        "mereb.cloud.api-key=",
        "telegram.bot-token=987654:SECRET_BOT_TOKEN_FOR_TEST",
        "telegram.channels.documents=-1001001",
        "telegram.channels.images=-1001002",
        "telegram.channels.videos=-1001003",
        "telegram.channels.backups=-1001004",
        "telegram.channels.cv=-1001005",
        "telegram.channels.tenders=-1001006",
        "telegram.channels.misc=-1001007"
})
class TelegramStorageIntegrationTests {

    private static final String BOT_TOKEN = "987654:SECRET_BOT_TOKEN_FOR_TEST";
    private static final HttpServer SERVER;
    private static final int PORT;
    private static final AtomicInteger MSG_SEQ = new AtomicInteger(100);
    private static final Map<String, byte[]> FILE_STORE = new ConcurrentHashMap<>();
    private static final AtomicReference<String> LAST_SEND_BODY = new AtomicReference<>("");
    private static final AtomicReference<String> LAST_DELETE_BODY = new AtomicReference<>("");
    private static final AtomicBoolean FAIL_NEXT_SEND = new AtomicBoolean(false);
    private static final AtomicInteger SEND_COUNT = new AtomicInteger(0);

    static {
        try {
            SERVER = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            PORT = SERVER.getAddress().getPort();

            SERVER.createContext("/bot" + BOT_TOKEN + "/sendDocument", ex -> {
                SEND_COUNT.incrementAndGet();
                byte[] body = ex.getRequestBody().readAllBytes();
                LAST_SEND_BODY.set(new String(body, StandardCharsets.ISO_8859_1));
                if (FAIL_NEXT_SEND.getAndSet(false)) {
                    byte[] err = ("{\"ok\":false,\"error_code\":401,\"description\":\"Unauthorized " + BOT_TOKEN + "\"}")
                            .getBytes(StandardCharsets.UTF_8);
                    ex.getResponseHeaders().add("Content-Type", "application/json");
                    ex.sendResponseHeaders(401, err.length);
                    try (OutputStream os = ex.getResponseBody()) { os.write(err); }
                    return;
                }
                int msgId = MSG_SEQ.incrementAndGet();
                String fileId = "tg_file_" + msgId;
                FILE_STORE.put(fileId, extractFileBytes(body, ex.getRequestHeaders().getFirst("Content-Type")));
                String json = "{\"ok\":true,\"result\":{\"message_id\":" + msgId
                        + ",\"document\":{\"file_id\":\"" + fileId + "\",\"file_unique_id\":\"uniq_" + msgId + "\"}}}";
                byte[] out = json.getBytes(StandardCharsets.UTF_8);
                ex.getResponseHeaders().add("Content-Type", "application/json");
                ex.sendResponseHeaders(200, out.length);
                try (OutputStream os = ex.getResponseBody()) { os.write(out); }
            });

            SERVER.createContext("/bot" + BOT_TOKEN + "/getFile", ex -> {
                String query = ex.getRequestURI().getQuery();
                String fileId = query != null && query.startsWith("file_id=") ? query.substring("file_id=".length()) : "";
                byte[] data = FILE_STORE.get(fileId);
                if (data == null) {
                    byte[] err = "{\"ok\":false,\"error_code\":404,\"description\":\"file not found\"}".getBytes(StandardCharsets.UTF_8);
                    ex.getResponseHeaders().add("Content-Type", "application/json");
                    ex.sendResponseHeaders(404, err.length);
                    try (OutputStream os = ex.getResponseBody()) { os.write(err); }
                    return;
                }
                String json = "{\"ok\":true,\"result\":{\"file_id\":\"" + fileId + "\",\"file_path\":\"docs/" + fileId
                        + ".bin\",\"file_size\":" + data.length + "}}";
                byte[] out = json.getBytes(StandardCharsets.UTF_8);
                ex.getResponseHeaders().add("Content-Type", "application/json");
                ex.sendResponseHeaders(200, out.length);
                try (OutputStream os = ex.getResponseBody()) { os.write(out); }
            });

            SERVER.createContext("/file/bot" + BOT_TOKEN + "/docs/", ex -> {
                String path = ex.getRequestURI().getPath();
                String file = path.substring(path.lastIndexOf('/') + 1);
                String fileId = file.replace(".bin", "");
                byte[] data = FILE_STORE.getOrDefault(fileId, new byte[0]);
                ex.sendResponseHeaders(200, data.length);
                try (OutputStream os = ex.getResponseBody()) { os.write(data); }
            });

            SERVER.createContext("/bot" + BOT_TOKEN + "/deleteMessage", ex -> {
                LAST_DELETE_BODY.set(new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
                byte[] out = "{\"ok\":true,\"result\":true}".getBytes(StandardCharsets.UTF_8);
                ex.getResponseHeaders().add("Content-Type", "application/json");
                ex.sendResponseHeaders(200, out.length);
                try (OutputStream os = ex.getResponseBody()) { os.write(out); }
            });

            SERVER.start();
        } catch (IOException e) {
            throw new IllegalStateException("Failed to start stub Telegram server", e);
        }
    }

    private static byte[] extractFileBytes(byte[] raw, String contentType) {
        if (contentType == null || !contentType.contains("boundary=")) return raw;
        String boundary = "--" + contentType.split("boundary=")[1].split(";")[0].trim();
        String str = new String(raw, StandardCharsets.ISO_8859_1);
        int docIdx = str.indexOf("name=\"document\"");
        if (docIdx < 0) return raw;
        int start = str.indexOf("\r\n\r\n", docIdx);
        if (start < 0) return raw;
        start += 4;
        int end = str.indexOf("\r\n" + boundary, start);
        if (end < 0) return raw;
        return Arrays.copyOfRange(raw, start, end);
    }

    @AfterAll
    static void stopServer() { SERVER.stop(0); }

    @DynamicPropertySource
    static void configureTelegramUrl(DynamicPropertyRegistry registry) {
        registry.add("telegram.api-base-url", () -> "http://127.0.0.1:" + PORT);
    }

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper om;
    @Autowired StoredFileRepository fileRepo;
    @Autowired StorageActivityLogRepository activityRepo;
    @Autowired JobRepository jobRepo;
    @Autowired UserRepository userRepo;

    @BeforeEach
    void reset() {
        LAST_SEND_BODY.set("");
        LAST_DELETE_BODY.set("");
        FAIL_NEXT_SEND.set(false);
        SEND_COUNT.set(0);
    }

    private String login(String email, String pw) throws Exception {
        MvcResult r = mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("email", email, "password", pw))))
                .andExpect(status().isOk()).andReturn();
        return om.readTree(r.getResponse().getContentAsString()).get("token").asText();
    }

    @Test
    void configExposesCategoriesAndLimitsWithoutSecrets() throws Exception {
        String tok = login("abebe@gmail.com", "Password123!");
        MvcResult res = mvc.perform(get("/api/storage/config").header("Authorization", "Bearer " + tok))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.botConfigured").value(true))
                .andExpect(jsonPath("$.maxUploadMb").value(50))
                .andExpect(jsonPath("$.maxBotDownloadMb").value(20))
                .andExpect(jsonPath("$.categories.length()").value(7))
                .andReturn();
        String body = res.getResponse().getContentAsString();
        assertThat(body).doesNotContain(BOT_TOKEN);
        assertThat(body).doesNotContain("-1001001");
        assertThat(body).contains("MEREB_STORAGE_DOCUMENTS", "MEREB_STORAGE_IMAGES", "MEREB_STORAGE_VIDEOS",
                "MEREB_STORAGE_BACKUPS", "MEREB_STORAGE_CV", "MEREB_STORAGE_TENDERS", "MEREB_STORAGE_MISC");
    }

    @Test
    void uploadDownloadPermissionSearchAndDeleteFullLifecycle() throws Exception {
        String seekerTok = login("abebe@gmail.com", "Password123!");
        String empTok = login("hr@ethiosoft.et", "Password123!");
        String supplierTok = login("bids@blueniletech.et", "Password123!");

        byte[] content = "%PDF-1.4 hello telegram cloud storage!".getBytes(StandardCharsets.UTF_8);
        MockMultipartFile doc = new MockMultipartFile("files", "policy.pdf", "application/pdf", content);

        MvcResult up = mvc.perform(multipart("/api/storage/files")
                        .file(doc)
                        .param("category", "DOCUMENTS")
                        .param("visibility", "PRIVATE")
                        .param("tags", "policy,hr")
                        .param("description", "Confidential policy")
                        .header("Authorization", "Bearer " + seekerTok))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.file.category").value("DOCUMENTS"))
                .andExpect(jsonPath("$.file.visibility").value("PRIVATE"))
                .andExpect(jsonPath("$.file.downloadAllowedViaBot").value(true))
                .andReturn();

        JsonNode upJson = om.readTree(up.getResponse().getContentAsString());
        long fileId = upJson.get("file").get("id").asLong();
        assertThat(up.getResponse().getContentAsString()).doesNotContain(BOT_TOKEN).doesNotContain("-1001001");
        assertThat(LAST_SEND_BODY.get()).contains("-1001001").contains("policy.pdf");

        // PRIVATE blocks other non-admin users
        mvc.perform(get("/api/storage/files/" + fileId).header("Authorization", "Bearer " + empTok))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/storage/files/" + fileId + "/download").header("Authorization", "Bearer " + empTok))
                .andExpect(status().isForbidden());

        // Share only with EMPLOYER role
        mvc.perform(patch("/api/storage/files/" + fileId + "/permissions")
                        .header("Authorization", "Bearer " + seekerTok)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("visibility", "SHARED", "allowedRoles", List.of("EMPLOYER")))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.visibility").value("SHARED"));

        // Employer can now search & download exact bytes; Supplier is still blocked
        mvc.perform(get("/api/storage/files?q=policy&category=DOCUMENTS").header("Authorization", "Bearer " + empTok))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(fileId));
        mvc.perform(get("/api/storage/files/" + fileId + "/download").header("Authorization", "Bearer " + supplierTok))
                .andExpect(status().isForbidden());

        MvcResult dl = mvc.perform(get("/api/storage/files/" + fileId + "/download").header("Authorization", "Bearer " + empTok))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andReturn();
        assertThat(dl.getResponse().getContentAsByteArray()).isEqualTo(content);

        // Non-owner cannot delete
        mvc.perform(delete("/api/storage/files/" + fileId).header("Authorization", "Bearer " + empTok))
                .andExpect(status().isForbidden());

        // Owner deletes: calls Telegram deleteMessage, removes DB row, retains activity log
        mvc.perform(delete("/api/storage/files/" + fileId).header("Authorization", "Bearer " + seekerTok))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.deleted").value(true))
                .andExpect(jsonPath("$.telegramDeleted").value(true));
        assertThat(LAST_DELETE_BODY.get()).contains("-1001001");
        assertThat(fileRepo.findById(fileId)).isEmpty();
        assertThat(activityRepo.findTop40ByStoredFileIdOrderByCreatedAtDesc(fileId))
                .extracting(StorageActivityLog::getAction)
                .contains("UPLOAD", "PERMISSION_UPDATE", "DOWNLOAD", "DELETE");
    }

    @Test
    void multiFileUploadSupportsBatchAndPartialFailure() throws Exception {
        String tok = login("hr@ethiosoft.et", "Password123!");
        MockMultipartFile ok1 = new MockMultipartFile("files", "spec.pdf", "application/pdf", "%PDF-1.4 spec".getBytes(StandardCharsets.UTF_8));
        MockMultipartFile bad = new MockMultipartFile("files", "malware.exe", "application/octet-stream", "MZ".getBytes(StandardCharsets.UTF_8));
        MockMultipartFile ok2 = new MockMultipartFile("files", "notes.txt", "text/plain", "notes".getBytes(StandardCharsets.UTF_8));

        mvc.perform(multipart("/api/storage/files")
                        .file(ok1).file(bad).file(ok2)
                        .param("category", "TENDERS")
                        .param("visibility", "PRIVATE")
                        .header("Authorization", "Bearer " + tok))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.uploaded.length()").value(2))
                .andExpect(jsonPath("$.errors.length()").value(1));
        assertThat(LAST_SEND_BODY.get()).contains("-1001006");
    }

    @Test
    void cvUploadStoresInCvChannelAndEnforcesDownloadAuth() throws Exception {
        String seekerTok = login("abebe@gmail.com", "Password123!");
        String empTok = login("hr@ethiosoft.et", "Password123!");
        String otherTok = login("bids@blueniletech.et", "Password123!");

        User emp = userRepo.findByEmailIgnoreCase("hr@ethiosoft.et").orElseThrow();
        Job job = new Job();
        job.setRefCode("TG-" + UUID.randomUUID().toString().substring(0, 8));
        job.setPostedBy(emp);
        job.setTitle("Telegram Cloud Engineer");
        job.setOrganizationName("EthioSoft");
        job.setDescription("Job posting");
        job.setSalaryMinEtb(BigDecimal.valueOf(30000));
        job.setSalaryMaxEtb(BigDecimal.valueOf(45000));
        job.setDeadline(LocalDate.now().plusDays(10));
        job = jobRepo.save(job);

        byte[] cvBytes = "%PDF-1.4 my telegram cv".getBytes(StandardCharsets.UTF_8);
        MockMultipartFile cv = new MockMultipartFile("cv", "abebe-cv.pdf", "application/pdf", cvBytes);

        MvcResult apply = mvc.perform(multipart("/api/applications")
                        .file(cv)
                        .param("jobId", String.valueOf(job.getId()))
                        .param("coverLetter", "Excited to apply")
                        .header("Authorization", "Bearer " + seekerTok))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasCv").value(true))
                .andExpect(jsonPath("$.cvStorageFileId").isNumber())
                .andReturn();

        long appId = om.readTree(apply.getResponse().getContentAsString()).get("id").asLong();
        assertThat(LAST_SEND_BODY.get()).contains("-1001005");

        // Employer & Applicant can download; unrelated user gets 403
        MvcResult empDl = mvc.perform(get("/api/applications/" + appId + "/cv").header("Authorization", "Bearer " + empTok))
                .andExpect(status().isOk()).andReturn();
        assertThat(empDl.getResponse().getContentAsByteArray()).isEqualTo(cvBytes);
        mvc.perform(get("/api/applications/" + appId + "/cv").header("Authorization", "Bearer " + otherTok))
                .andExpect(status().isForbidden());
    }

    @Test
    void filesOver20MbAreBlockedFromBotDownloadWithClearMessage() throws Exception {
        String tok = login("abebe@gmail.com", "Password123!");
        User owner = userRepo.findByEmailIgnoreCase("abebe@gmail.com").orElseThrow();
        StoredFile big = new StoredFile();
        big.setOriginalName("backup-25mb.zip");
        big.setContentType("application/zip");
        big.setFileSize(25L * 1024L * 1024L);
        big.setCategory(StorageCategory.BACKUPS);
        big.setVisibility("PRIVATE");
        big.setTelegramChannelId("-1001004");
        big.setTelegramMessageId(999L);
        big.setTelegramFileId("tg_big_999");
        big.setDownloadAllowedViaBot(false);
        big.setOwner(owner);
        big = fileRepo.save(big);

        mvc.perform(get("/api/storage/files/" + big.getId() + "/download").header("Authorization", "Bearer " + tok))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.error").value(org.hamcrest.Matchers.containsString("20 MB")));

        assertThat(activityRepo.findTop40ByStoredFileIdOrderByCreatedAtDesc(big.getId()))
                .extracting(StorageActivityLog::getAction)
                .contains("DOWNLOAD_BLOCKED");
    }

    @Test
    void invalidExtensionRejectedBeforeCallingTelegram() throws Exception {
        String tok = login("abebe@gmail.com", "Password123!");
        MockMultipartFile wrong = new MockMultipartFile("files", "doc.pdf", "application/pdf", "%PDF".getBytes(StandardCharsets.UTF_8));
        mvc.perform(multipart("/api/storage/files")
                        .file(wrong)
                        .param("category", "IMAGES")
                        .header("Authorization", "Bearer " + tok))
                .andExpect(status().isBadRequest());
        assertThat(SEND_COUNT.get()).isZero();
    }

    @Test
    void telegramErrorsNeverLeakBotToken() throws Exception {
        String tok = login("abebe@gmail.com", "Password123!");
        FAIL_NEXT_SEND.set(true);
        MockMultipartFile doc = new MockMultipartFile("files", "test.txt", "text/plain", "hello".getBytes(StandardCharsets.UTF_8));
        MvcResult res = mvc.perform(multipart("/api/storage/files")
                        .file(doc)
                        .param("category", "MISC")
                        .header("Authorization", "Bearer " + tok))
                .andExpect(status().isBadGateway())
                .andReturn();
        assertThat(res.getResponse().getContentAsString()).doesNotContain(BOT_TOKEN);
    }

    @Test
    void editMetadataAndReplaceFileContentWork() throws Exception {
        String tok = login("abebe@gmail.com", "Password123!");
        MockMultipartFile orig = new MockMultipartFile("files", "draft.pdf", "application/pdf", "%PDF-v1".getBytes(StandardCharsets.UTF_8));
        MvcResult up = mvc.perform(multipart("/api/storage/files")
                        .file(orig)
                        .param("category", "DOCUMENTS")
                        .param("visibility", "PRIVATE")
                        .header("Authorization", "Bearer " + tok))
                .andExpect(status().isOk()).andReturn();
        long id = om.readTree(up.getResponse().getContentAsString()).get("file").get("id").asLong();

        // Edit metadata (rename, category, tags, description, visibility)
        mvc.perform(patch("/api/storage/files/" + id)
                        .header("Authorization", "Bearer " + tok)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of(
                                "originalName", "final-report",
                                "category", "TENDERS",
                                "visibility", "PUBLIC",
                                "tags", "final,approved",
                                "description", "Updated metadata"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.originalName").value("final-report.pdf"))
                .andExpect(jsonPath("$.category").value("TENDERS"))
                .andExpect(jsonPath("$.visibility").value("PUBLIC"))
                .andExpect(jsonPath("$.tags").value("final,approved"));

        // Replace file content in Telegram
        byte[] v2Bytes = "%PDF-v2-replacement".getBytes(StandardCharsets.UTF_8);
        MockMultipartFile v2 = new MockMultipartFile("file", "final-v2.pdf", "application/pdf", v2Bytes);
        mvc.perform(multipart("/api/storage/files/" + id + "/content")
                        .file(v2)
                        .param("category", "TENDERS")
                        .with(req -> { req.setMethod("PUT"); return req; })
                        .header("Authorization", "Bearer " + tok))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.originalName").value("final-v2.pdf"))
                .andExpect(jsonPath("$.fileSize").value(v2Bytes.length));

        // Verify activity logs include EDIT and REPLACE
        assertThat(activityRepo.findTop40ByStoredFileIdOrderByCreatedAtDesc(id))
                .extracting(StorageActivityLog::getAction)
                .contains("UPLOAD", "EDIT", "REPLACE");
    }
}
