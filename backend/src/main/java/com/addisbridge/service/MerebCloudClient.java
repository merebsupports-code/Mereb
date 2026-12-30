package com.addisbridge.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class MerebCloudClient {
    private static final Logger log = LoggerFactory.getLogger(MerebCloudClient.class);

    private final ObjectMapper objectMapper;
    private final RestClient restClient;
    private final String baseUrl;
    private final String apiKey;

    public record CloudUploadResult(Long cloudFileId, String category, long sizeBytes) {}

    public MerebCloudClient(
            ObjectMapper objectMapper,
            @Value("${mereb.cloud.url:}") String baseUrl,
            @Value("${mereb.cloud.api-key:}") String apiKey) {
        this.objectMapper = objectMapper;
        this.baseUrl = normalize(baseUrl);
        this.apiKey = apiKey == null ? "" : apiKey.trim();

        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout((int) Duration.ofSeconds(5).toMillis());
        factory.setReadTimeout((int) Duration.ofSeconds(120).toMillis());
        this.restClient = RestClient.builder().requestFactory(factory).build();
    }

    public boolean isConfigured() {
        return !baseUrl.isEmpty() && !apiKey.isEmpty();
    }

    public Map<String, Object> checkStatus() {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("configured", isConfigured());
        out.put("url", baseUrl);
        if (!isConfigured()) {
            out.put("connected", false);
            out.put("status", "UNCONFIGURED");
            return out;
        }
        try {
            ResponseEntity<String> res = restClient.get()
                    .uri(baseUrl + "/api/files")
                    .header("X-API-Key", apiKey)
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (req, resp) -> {})
                    .toEntity(String.class);
            boolean ok = res.getStatusCode().is2xxSuccessful();
            out.put("connected", ok);
            out.put("status", ok ? "CONNECTED" : "AUTH_OR_API_ERROR_" + res.getStatusCode().value());
            if (ok && res.getBody() != null) {
                JsonNode arr = objectMapper.readTree(res.getBody());
                if (arr.isArray()) out.put("projectFileCount", arr.size());
            }
        } catch (Exception ex) {
            out.put("connected", false);
            out.put("status", "UNREACHABLE");
        }
        return out;
    }

    public CloudUploadResult upload(byte[] content, String filename, String contentType,
                                    String category, String description, String tags, String visibility) {
        if (!isConfigured()) return null;
        String finalName = (filename == null || filename.isBlank()) ? "file.bin" : filename;
        MediaType mt = parseMediaType(contentType);

        HttpHeaders fileHeaders = new HttpHeaders();
        fileHeaders.setContentType(mt);
        ByteArrayResource resource = new ByteArrayResource(content) {
            @Override
            public String getFilename() {
                return finalName;
            }
        };

        MultiValueMap<String, Object> form = new LinkedMultiValueMap<>();
        form.add("files", new HttpEntity<>(resource, fileHeaders));
        form.add("category", (category == null || category.isBlank()) ? "AUTO" : category);
        form.add("visibility", (visibility == null || visibility.isBlank()) ? "PRIVATE" : visibility);
        if (description != null && !description.isBlank()) form.add("description", description);
        if (tags != null && !tags.isBlank()) form.add("tags", tags);

        try {
            ResponseEntity<String> res = restClient.post()
                    .uri(baseUrl + "/api/files")
                    .header("X-API-Key", apiKey)
                    .contentType(MediaType.MULTIPART_FORM_DATA)
                    .body(form)
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (req, resp) -> {})
                    .toEntity(String.class);

            if (!res.getStatusCode().is2xxSuccessful() || res.getBody() == null) {
                log.warn("Mereb Cloud upload returned HTTP {}", res.getStatusCode().value());
                return null;
            }
            JsonNode root = objectMapper.readTree(res.getBody());
            JsonNode file = root.path("file");
            long id = file.path("id").asLong(0);
            if (id <= 0) return null;
            String tgCat = file.path("tg_category").asText(category);
            return new CloudUploadResult(id, tgCat, content.length);
        } catch (Exception ex) {
            log.warn("Mereb Cloud upload failed ({}), will fall back to direct Telegram", ex.getClass().getSimpleName());
            return null;
        }
    }

    public byte[] download(Long cloudFileId) {
        if (!isConfigured() || cloudFileId == null || cloudFileId <= 0) return null;
        try {
            ResponseEntity<byte[]> res = restClient.get()
                    .uri(baseUrl + "/api/files/" + cloudFileId + "/download")
                    .header("X-API-Key", apiKey)
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (req, resp) -> {})
                    .toEntity(byte[].class);
            if (!res.getStatusCode().is2xxSuccessful()) {
                log.warn("Mereb Cloud download returned HTTP {} for file {}", res.getStatusCode().value(), cloudFileId);
                return null;
            }
            return res.getBody();
        } catch (Exception ex) {
            log.warn("Mereb Cloud download failed ({})", ex.getClass().getSimpleName());
            return null;
        }
    }

    public boolean deletePermanent(Long cloudFileId) {
        if (!isConfigured() || cloudFileId == null || cloudFileId <= 0) return false;
        try {
            ResponseEntity<String> res = restClient.delete()
                    .uri(baseUrl + "/api/files/" + cloudFileId + "?permanent=1")
                    .header("X-API-Key", apiKey)
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (req, resp) -> {})
                    .toEntity(String.class);
            return res.getStatusCode().is2xxSuccessful();
        } catch (Exception ex) {
            log.warn("Mereb Cloud delete failed ({})", ex.getClass().getSimpleName());
            return false;
        }
    }

    private static MediaType parseMediaType(String value) {
        if (value == null || value.isBlank()) return MediaType.APPLICATION_OCTET_STREAM;
        try { return MediaType.parseMediaType(value); }
        catch (InvalidMediaTypeException ignored) { return MediaType.APPLICATION_OCTET_STREAM; }
    }

    private static String normalize(String raw) {
        if (raw == null) return "";
        String t = raw.trim();
        while (t.endsWith("/")) t = t.substring(0, t.length() - 1);
        return t;
    }
}
