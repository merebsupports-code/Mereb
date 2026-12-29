package et.addisbridge.controller;

import et.addisbridge.exception.ApiException;
import et.addisbridge.security.AuthSupport;
import et.addisbridge.security.AuthUser;
import et.addisbridge.service.FileStorageService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

@RestController
@RequestMapping("/api/files")
@Tag(name = "Files", description = "Secure authenticated file upload and download with sealed-bid confidentiality guards")
public class FilesController {
    private final FileStorageService storage;
    private final JdbcTemplate jdbc;

    public FilesController(FileStorageService storage, JdbcTemplate jdbc) {
        this.storage = storage;
        this.jdbc = jdbc;
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload a document (CV, trade license, tender spec, or bid attachment)")
    public Map<String, Object> upload(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "purpose", defaultValue = "GENERAL") String purpose,
            @RequestParam(value = "entityType", required = false) String entityType,
            @RequestParam(value = "entityId", required = false) Long entityId
    ) {
        AuthUser user = AuthSupport.requireUser();
        boolean isSealed = "BID_PROPOSAL".equalsIgnoreCase(purpose);
        return storage.store(file, user.id(), purpose.toUpperCase(), entityType, entityId, isSealed);
    }

    @GetMapping("/{id}/download")
    @Operation(summary = "Download an authorized document (blocks sealed bid files prior to opening)")
    public ResponseEntity<Resource> download(@PathVariable long id) {
        AuthUser user = AuthSupport.requireUser();
        var rows = jdbc.queryForList("SELECT * FROM stored_files WHERE id = ?", id);
        if (rows.isEmpty()) throw ApiException.notFound("File not found.");
        Map<String, Object> f = rows.getFirst();

        long ownerId = ((Number) f.get("owner_user_id")).longValue();
        boolean isSealed = Boolean.TRUE.equals(f.get("is_sealed"));
        if (isSealed && ownerId != user.id()) {
            throw ApiException.forbidden("This file belongs to a sealed electronic bid and cannot be accessed before formal unsealing.");
        }

        Path path = storage.resolvePath(String.valueOf(f.get("stored_name")));
        if (!Files.exists(path)) throw ApiException.notFound("Stored file payload not found on disk.");

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + f.get("original_name") + "\"")
                .header("X-Content-Type-Options", "nosniff")
                .contentType(MediaType.parseMediaType(String.valueOf(f.get("content_type"))))
                .body(new FileSystemResource(path));
    }
}
