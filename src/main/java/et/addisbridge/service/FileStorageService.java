package et.addisbridge.service;

import et.addisbridge.config.AppProperties;
import et.addisbridge.exception.ApiException;
import et.addisbridge.security.BidSealCryptoService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.PreparedStatement;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class FileStorageService {
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".csv", ".txt", ".png", ".jpg", ".jpeg", ".zip"
    );
    private static final long MAX_BYTES = 10L * 1024 * 1024;

    private final Path uploadRoot;
    private final JdbcTemplate jdbc;
    private final BidSealCryptoService crypto;

    public FileStorageService(AppProperties properties, JdbcTemplate jdbc, BidSealCryptoService crypto) {
        this.uploadRoot = Path.of(properties.getUploadDir()).toAbsolutePath().normalize();
        this.jdbc = jdbc;
        this.crypto = crypto;
        try {
            Files.createDirectories(uploadRoot);
        } catch (IOException e) {
            throw new IllegalStateException("Cannot initialize upload directory: " + uploadRoot, e);
        }
    }

    public Map<String, Object> store(MultipartFile file, long ownerUserId, String purpose,
                                     String entityType, Long entityId, boolean isSealed) {
        if (file == null || file.isEmpty()) {
            throw ApiException.badRequest("Uploaded file is empty.");
        }
        if (file.getSize() > MAX_BYTES) {
            throw ApiException.badRequest("File size exceeds 10 MB limit.");
        }

        String originalName = sanitizeFilename(file.getOriginalFilename());
        String ext = getExtension(originalName).toLowerCase();
        if (!ALLOWED_EXTENSIONS.contains(ext)) {
            throw ApiException.badRequest("Unsupported file type (" + ext + "). Allowed: PDF, DOC, DOCX, XLS, XLSX, CSV, TXT, PNG, JPG, ZIP.");
        }

        try {
            byte[] bytes = file.getBytes();
            String sha256 = crypto.sha256Hex(bytes);
            String storedName = UUID.randomUUID() + ext;
            Path target = uploadRoot.resolve(storedName).normalize();
            if (!target.startsWith(uploadRoot)) {
                throw ApiException.badRequest("Invalid storage path.");
            }
            Files.write(target, bytes);

            String contentType = file.getContentType() != null ? file.getContentType() : "application/octet-stream";
            KeyHolder kh = new GeneratedKeyHolder();
            jdbc.update(con -> {
                PreparedStatement ps = con.prepareStatement(
                        """
                        INSERT INTO stored_files
                            (owner_user_id, original_name, stored_name, content_type, file_size, purpose, entity_type, entity_id, sha256_hash, is_sealed)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        new String[]{"id"}
                );
                ps.setLong(1, ownerUserId);
                ps.setString(2, originalName);
                ps.setString(3, storedName);
                ps.setString(4, contentType);
                ps.setLong(5, bytes.length);
                ps.setString(6, purpose);
                ps.setString(7, entityType);
                if (entityId != null) ps.setLong(8, entityId); else ps.setNull(8, java.sql.Types.BIGINT);
                ps.setString(9, sha256);
                ps.setBoolean(10, isSealed);
                return ps;
            }, kh);

            long id = kh.getKey().longValue();
            return jdbc.queryForMap("SELECT id, original_name, content_type, file_size, purpose, sha256_hash, is_sealed, created_at FROM stored_files WHERE id = ?", id);
        } catch (ApiException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalStateException("Failed to store uploaded file", e);
        }
    }

    public Path resolvePath(String storedName) {
        Path path = uploadRoot.resolve(storedName).normalize();
        if (!path.startsWith(uploadRoot)) {
            throw ApiException.forbidden("Invalid file path.");
        }
        return path;
    }

    private String sanitizeFilename(String raw) {
        if (raw == null || raw.isBlank()) return "document.pdf";
        String base = raw.replace("\\", "/");
        base = base.substring(base.lastIndexOf('/') + 1);
        return base.replaceAll("[^a-zA-Z0-9._ -]", "_").trim();
    }

    private String getExtension(String name) {
        int idx = name.lastIndexOf('.');
        return idx >= 0 ? name.substring(idx) : "";
    }
}
