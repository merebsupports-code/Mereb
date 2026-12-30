package com.addisbridge.service;

import com.addisbridge.entity.StorageCategory;
import com.addisbridge.exception.GlobalExceptionHandler.ApiException;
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
import org.springframework.web.client.RestClientException;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.time.Duration;
import java.util.*;

@Service
public class TelegramStorageService {
    private static final Logger log = LoggerFactory.getLogger(TelegramStorageService.class);

    public static final long MAX_UPLOAD_BYTES = 50L * 1024 * 1024;       // 50 MB Standard Bot API upload limit
    public static final long MAX_BOT_DOWNLOAD_BYTES = 20L * 1024 * 1024; // 20 MB Standard Bot API download limit

    private final ObjectMapper objectMapper;
    private final RestClient restClient;
    private final String apiBaseUrl;
    private final String botToken;
    private final Map<StorageCategory, String> channelIds = new EnumMap<>(StorageCategory.class);

    public record TelegramUploadResult(
            String channelId,
            Long messageId,
            String fileId,
            String fileUniqueId,
            String method,
            long size
    ) {}

    public TelegramStorageService(
            ObjectMapper objectMapper,
            @Value("${telegram.api-base-url:https://api.telegram.org}") String apiBaseUrl,
            @Value("${telegram.bot-token:}") String botToken,
            @Value("${telegram.channels.documents:}") String documentsChannel,
            @Value("${telegram.channels.images:}") String imagesChannel,
            @Value("${telegram.channels.videos:}") String videosChannel,
            @Value("${telegram.channels.backups:}") String backupsChannel,
            @Value("${telegram.channels.cv:}") String cvChannel,
            @Value("${telegram.channels.tenders:}") String tendersChannel,
            @Value("${telegram.channels.misc:}") String miscChannel) {
        this.objectMapper = objectMapper;
        this.apiBaseUrl = normalizeBaseUrl(apiBaseUrl);
        this.botToken = clean(botToken);

        channelIds.put(StorageCategory.DOCUMENTS, clean(documentsChannel));
        channelIds.put(StorageCategory.IMAGES, clean(imagesChannel));
        channelIds.put(StorageCategory.VIDEOS, clean(videosChannel));
        channelIds.put(StorageCategory.BACKUPS, clean(backupsChannel));
        channelIds.put(StorageCategory.CV, clean(cvChannel));
        channelIds.put(StorageCategory.TENDERS, clean(tendersChannel));
        channelIds.put(StorageCategory.MISC, clean(miscChannel));

        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout((int) Duration.ofSeconds(10).toMillis());
        factory.setReadTimeout((int) Duration.ofSeconds(120).toMillis());
        this.restClient = RestClient.builder().requestFactory(factory).build();
    }

    public boolean isBotConfigured() {
        return !botToken.isEmpty() && !apiBaseUrl.isEmpty();
    }

    public boolean isChannelConfigured(StorageCategory category) {
        return !channelIds.getOrDefault(category, "").isEmpty();
    }

    public Map<StorageCategory, Boolean> channelStatusMap() {
        Map<StorageCategory, Boolean> out = new EnumMap<>(StorageCategory.class);
        for (StorageCategory c : StorageCategory.values()) {
            out.put(c, isBotConfigured() && isChannelConfigured(c));
        }
        return out;
    }

    public String requireChannelId(StorageCategory category) {
        if (!isBotConfigured()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Telegram Cloud Storage is not configured. Missing: TELEGRAM_BOT_TOKEN.");
        }
        String chatId = channelIds.getOrDefault(category, "");
        if (chatId.isEmpty()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Telegram storage channel is not configured for category " + category.name()
                            + ". Set TELEGRAM_CHANNEL_" + category.name() + " (" + category.getChannelName() + ").");
        }
        return chatId;
    }

    public TelegramUploadResult uploadDocument(byte[] content, String safeFilename, String contentType,
                                               StorageCategory category, String caption) {
        String channelId = requireChannelId(category);
        if (content == null || content.length == 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Uploaded file is empty.");
        }
        if (content.length > MAX_UPLOAD_BYTES) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE,
                    "File exceeds the 50 MB Standard Telegram Bot API upload limit.");
        }

        String finalName = (safeFilename == null || safeFilename.isBlank()) ? "file.bin" : safeFilename;
        MediaType partType = parseMediaType(contentType);

        HttpHeaders fileHeaders = new HttpHeaders();
        fileHeaders.setContentType(partType);
        ByteArrayResource resource = new ByteArrayResource(content) {
            @Override
            public String getFilename() {
                return finalName;
            }
        };

        MultiValueMap<String, Object> form = new LinkedMultiValueMap<>();
        form.add("chat_id", channelId);
        form.add("document", new HttpEntity<>(resource, fileHeaders));
        if (caption != null && !caption.isBlank()) {
            form.add("caption", caption.length() > 1000 ? caption.substring(0, 1000) : caption);
        }

        String endpoint = botEndpoint("sendDocument");
        ResponseEntity<String> response;
        try {
            response = restClient.post()
                    .uri(endpoint)
                    .contentType(MediaType.MULTIPART_FORM_DATA)
                    .body(form)
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (req, res) -> {})
                    .toEntity(String.class);
        } catch (RestClientException ex) {
            // Never log ex.getMessage() because it may include the bot token in the URI.
            log.warn("Telegram sendDocument failed for category {} ({})", category, ex.getClass().getSimpleName());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Could not reach Telegram Bot API for upload.");
        }

        JsonNode result = parseOkResult(response, "upload");
        long messageId = result.path("message_id").asLong(-1);
        if (messageId <= 0) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Telegram did not return a message ID for the uploaded file.");
        }

        // Standard sendDocument returns result.document, but Telegram may classify some media types under video/animation/audio/photo.
        String method = "document";
        JsonNode fileNode = result.path("document");
        if (!fileNode.isObject() || fileNode.path("file_id").asText("").isBlank()) {
            for (String candidate : List.of("video", "animation", "audio")) {
                JsonNode n = result.path(candidate);
                if (n.isObject() && !n.path("file_id").asText("").isBlank()) {
                    fileNode = n;
                    method = candidate;
                    break;
                }
            }
        }
        if ((!fileNode.isObject() || fileNode.path("file_id").asText("").isBlank())
                && result.path("photo").isArray() && !result.path("photo").isEmpty()) {
            JsonNode arr = result.path("photo");
            fileNode = arr.get(arr.size() - 1);
            method = "photo";
        }

        String fileId = fileNode.path("file_id").asText("").trim();
        String uniqueId = fileNode.path("file_unique_id").asText("").trim();
        if (fileId.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Telegram did not return a file ID for the uploaded file.");
        }

        return new TelegramUploadResult(channelId, messageId, fileId, uniqueId, method, content.length);
    }

    public byte[] downloadFile(String telegramFileId, long knownFileSize) {
        if (!isBotConfigured()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Telegram Cloud Storage is not configured. Missing: TELEGRAM_BOT_TOKEN.");
        }
        if (knownFileSize > MAX_BOT_DOWNLOAD_BYTES) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "This file exceeds the 20 MB Standard Telegram Bot API download limit. "
                            + "Download it directly from its private Telegram storage channel.");
        }
        if (telegramFileId == null || telegramFileId.isBlank()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Missing Telegram file reference.");
        }

        URI getFileUri = UriComponentsBuilder.fromUriString(botEndpoint("getFile"))
                .queryParam("file_id", telegramFileId.trim())
                .build()
                .encode()
                .toUri();

        ResponseEntity<String> metaResp;
        try {
            metaResp = restClient.get()
                    .uri(getFileUri)
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (req, res) -> {})
                    .toEntity(String.class);
        } catch (RestClientException ex) {
            log.warn("Telegram getFile failed ({})", ex.getClass().getSimpleName());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Could not reach Telegram Bot API to locate file.");
        }

        JsonNode result = parseOkResult(metaResp, "download");
        long remoteSize = result.path("file_size").asLong(0);
        if (remoteSize > MAX_BOT_DOWNLOAD_BYTES) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "This file exceeds the 20 MB Standard Telegram Bot API download limit. "
                            + "Download it directly from its private Telegram storage channel.");
        }

        String filePath = result.path("file_path").asText("").trim();
        if (filePath.isEmpty() || filePath.contains("..") || filePath.contains("://")) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Telegram returned an invalid file path.");
        }
        if (filePath.startsWith("/")) {
            filePath = filePath.substring(1);
        }

        String downloadUrl = apiBaseUrl + "/file/bot" + botToken + "/" + filePath;
        ResponseEntity<byte[]> fileResp;
        try {
            fileResp = restClient.get()
                    .uri(URI.create(downloadUrl))
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (req, res) -> {})
                    .toEntity(byte[].class);
        } catch (RestClientException ex) {
            log.warn("Telegram file content download failed ({})", ex.getClass().getSimpleName());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Could not download file contents from Telegram.");
        }

        if (fileResp.getStatusCode().isError() || fileResp.getBody() == null) {
            log.warn("Telegram file content download returned HTTP {}", fileResp.getStatusCode().value());
            throw new ApiException(HttpStatus.BAD_GATEWAY,
                    "Telegram file download failed (HTTP " + fileResp.getStatusCode().value() + ").");
        }
        return fileResp.getBody();
    }

    public boolean deleteMessage(String channelId, Long messageId) {
        if (!isBotConfigured() || channelId == null || channelId.isBlank() || messageId == null || messageId <= 0) {
            return false;
        }
        String endpoint = botEndpoint("deleteMessage");
        try {
            ResponseEntity<String> resp = restClient.post()
                    .uri(endpoint)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("chat_id", channelId, "message_id", messageId))
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (req, res) -> {})
                    .toEntity(String.class);

            if (resp.getStatusCode().isError() || resp.getBody() == null) {
                log.warn("Telegram deleteMessage returned HTTP {}", resp.getStatusCode().value());
                return false;
            }
            JsonNode root = objectMapper.readTree(resp.getBody());
            if (!root.path("ok").asBoolean(false)) {
                log.warn("Telegram deleteMessage returned ok=false (error_code={})", root.path("error_code").asInt(-1));
                return false;
            }
            return true;
        } catch (Exception ex) {
            log.warn("Telegram deleteMessage failed ({})", ex.getClass().getSimpleName());
            return false;
        }
    }

    private JsonNode parseOkResult(ResponseEntity<String> response, String action) {
        int code = response.getStatusCode().value();
        String body = response.getBody();
        if (body == null || body.isBlank()) {
            throw new ApiException(HttpStatus.BAD_GATEWAY,
                    "Telegram Bot API returned an empty response during " + action + " (HTTP " + code + ").");
        }
        JsonNode root;
        try {
            root = objectMapper.readTree(body);
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Telegram Bot API returned an invalid JSON response.");
        }

        if (response.getStatusCode().isError() || !root.path("ok").asBoolean(false)) {
            int tgCode = root.path("error_code").asInt(code);
            String desc = sanitizeTelegramError(root.path("description").asText(""));
            log.warn("Telegram Bot API {} rejected (code={})", action, tgCode);

            if (tgCode == 401 || tgCode == 404 && desc.toLowerCase().contains("not found") && desc.toLowerCase().contains("token")) {
                throw new ApiException(HttpStatus.BAD_GATEWAY, "Telegram Bot authentication failed. Check TELEGRAM_BOT_TOKEN.");
            }
            if (tgCode == 413 || desc.toLowerCase().contains("too big")) {
                throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY,
                        action.equals("download")
                                ? "This file exceeds the 20 MB Standard Telegram Bot API download limit."
                                : "This file exceeds the 50 MB Standard Telegram Bot API upload limit.");
            }
            String safeMsg = desc.isEmpty()
                    ? "Telegram Bot API " + action + " failed (HTTP " + tgCode + ")."
                    : "Telegram Bot API " + action + " failed: " + desc;
            throw new ApiException(HttpStatus.BAD_GATEWAY, safeMsg);
        }

        JsonNode result = root.get("result");
        if (result == null || !result.isObject()) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Telegram Bot API response did not include a result object.");
        }
        return result;
    }

    private String sanitizeTelegramError(String desc) {
        if (desc == null) return "";
        String out = desc.trim();
        if (!botToken.isEmpty()) {
            out = out.replace(botToken, "[REDACTED]");
        }
        return out.length() > 200 ? out.substring(0, 200) : out;
    }

    private String botEndpoint(String method) {
        return apiBaseUrl + "/bot" + botToken + "/" + method;
    }

    private static MediaType parseMediaType(String value) {
        if (value == null || value.isBlank()) return MediaType.APPLICATION_OCTET_STREAM;
        try {
            return MediaType.parseMediaType(value);
        } catch (InvalidMediaTypeException ignored) {
            return MediaType.APPLICATION_OCTET_STREAM;
        }
    }

    private static String normalizeBaseUrl(String raw) {
        if (raw == null) return "";
        String t = raw.trim();
        while (t.endsWith("/")) t = t.substring(0, t.length() - 1);
        return t;
    }

    private static String clean(String raw) {
        return raw == null ? "" : raw.trim();
    }
}
