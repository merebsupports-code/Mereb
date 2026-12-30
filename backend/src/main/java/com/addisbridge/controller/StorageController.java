package com.addisbridge.controller;

import com.addisbridge.entity.StorageCategory;
import com.addisbridge.entity.StoredFile;
import com.addisbridge.exception.GlobalExceptionHandler.ApiException;
import com.addisbridge.security.AuthUser;
import com.addisbridge.service.CloudStorageService;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.*;

@RestController
@RequestMapping("/api/storage")
public class StorageController {
    private final CloudStorageService storage;

    public StorageController(CloudStorageService storage) {
        this.storage = storage;
    }

    @GetMapping("/config")
    public Map<String, Object> config() {
        return storage.getConfig();
    }

    @GetMapping("/cloud-status")
    public Map<String, Object> cloudStatus() {
        return storage.getCloudStatus();
    }

    @GetMapping("/stats")
    public Map<String, Object> stats(Authentication auth) {
        return storage.getStats((AuthUser) auth.getPrincipal());
    }

    @GetMapping("/files")
    public List<Map<String, Object>> listFiles(@RequestParam(required = false) String q,
                                               @RequestParam(required = false) String category,
                                               @RequestParam(required = false) String visibility,
                                               @RequestParam(required = false) Boolean mine,
                                               Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        return storage.listAccessibleFiles(au, q, category, visibility, mine).stream()
                .map(f -> storage.toDto(f, au))
                .toList();
    }

    @GetMapping("/files/{id}")
    public Map<String, Object> getFile(@PathVariable Long id, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        StoredFile sf = storage.getAccessibleFile(id, au);
        Map<String, Object> dto = new LinkedHashMap<>(storage.toDto(sf, au));
        dto.put("activity", storage.getFileActivity(id, au).stream().map(storage::toActivityDto).toList());
        return dto;
    }

    @PostMapping(value = "/files", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, Object> upload(@RequestParam(value = "files", required = false) List<MultipartFile> files,
                                      @RequestParam(value = "file", required = false) MultipartFile singleFile,
                                      @RequestParam(defaultValue = "DOCUMENTS") String category,
                                      @RequestParam(defaultValue = "PRIVATE") String visibility,
                                      @RequestParam(required = false) String allowedRoles,
                                      @RequestParam(required = false) String description,
                                      @RequestParam(required = false) String tags,
                                      Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        StorageCategory cat = StorageCategory.fromString(category)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Invalid storage category: " + category));

        List<MultipartFile> batch = new ArrayList<>();
        if (files != null) {
            for (MultipartFile f : files) if (f != null && !f.isEmpty()) batch.add(f);
        }
        if (singleFile != null && !singleFile.isEmpty()) {
            batch.add(singleFile);
        }
        if (batch.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please select at least one file to upload.");
        }
        if (batch.size() > 10) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You can upload up to 10 files at once.");
        }

        // Single-file upload surfaces errors directly; multi-file returns per-file results.
        if (batch.size() == 1) {
            StoredFile saved = storage.uploadFile(batch.get(0), cat, visibility, allowedRoles,
                    description, tags, "GENERAL", null, au);
            Map<String, Object> dto = storage.toDto(saved, au);
            return Map.of("uploaded", List.of(dto), "errors", List.of(), "file", dto);
        }

        List<Map<String, Object>> uploaded = new ArrayList<>();
        List<Map<String, String>> errors = new ArrayList<>();
        for (MultipartFile f : batch) {
            String name = Objects.requireNonNullElse(f.getOriginalFilename(), "file");
            try {
                StoredFile saved = storage.uploadFile(f, cat, visibility, allowedRoles,
                        description, tags, "GENERAL", null, au);
                uploaded.add(storage.toDto(saved, au));
            } catch (ApiException ex) {
                errors.add(Map.of("fileName", name, "error", ex.getMessage()));
            }
        }
        if (uploaded.isEmpty() && !errors.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    errors.get(0).get("fileName") + ": " + errors.get(0).get("error"));
        }
        return Map.of("uploaded", uploaded, "errors", errors);
    }

    @GetMapping("/files/{id}/download")
    public ResponseEntity<byte[]> download(@PathVariable Long id, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        CloudStorageService.DownloadedFile df = storage.downloadFile(id, au);
        StoredFile meta = df.metadata();
        MediaType mt = parseSafeMediaType(meta.getContentType());
        ContentDisposition disp = ContentDisposition.attachment()
                .filename(meta.getOriginalName(), StandardCharsets.UTF_8)
                .build();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disp.toString())
                .header("X-Content-Type-Options", "nosniff")
                .contentType(mt)
                .contentLength(df.bytes().length)
                .body(df.bytes());
    }

    @PatchMapping("/files/{id}")
    public Map<String, Object> editMetadata(@PathVariable Long id,
                                            @RequestBody Map<String, Object> body,
                                            Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        return storage.toDto(storage.updateFileMetadata(id, body, au), au);
    }

    @PutMapping(value = "/files/{id}/content", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, Object> replaceContent(@PathVariable Long id,
                                              @RequestParam("file") MultipartFile file,
                                              @RequestParam(required = false) String category,
                                              Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        return storage.toDto(storage.replaceFileContent(id, file, category, au), au);
    }

    @PatchMapping("/files/{id}/permissions")
    public Map<String, Object> updatePermissions(@PathVariable Long id,
                                                 @RequestBody Map<String, Object> body,
                                                 Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        return storage.toDto(storage.updatePermissions(id, body, au), au);
    }

    @DeleteMapping("/files/{id}")
    public Map<String, Object> delete(@PathVariable Long id, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        return storage.deleteFile(id, au);
    }

    @GetMapping("/activity")
    public List<Map<String, Object>> activity(Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        return storage.getActivity(au).stream().map(storage::toActivityDto).toList();
    }

    private static MediaType parseSafeMediaType(String raw) {
        if (raw == null || raw.isBlank()) return MediaType.APPLICATION_OCTET_STREAM;
        try {
            return MediaType.parseMediaType(raw);
        } catch (InvalidMediaTypeException ignored) {
            return MediaType.APPLICATION_OCTET_STREAM;
        }
    }
}
