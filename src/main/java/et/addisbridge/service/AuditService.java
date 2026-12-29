package et.addisbridge.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import et.addisbridge.security.AuthUser;
import et.addisbridge.security.BidSealCryptoService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Immutable SHA-256 hash-chained audit ledger.
 * Every security-sensitive and business-critical action is linked to the previous entry hash
 * so administrators can cryptographically verify tamper-evidence across the entire trail.
 */
@Service
public class AuditService {
    private static final String GENESIS_HASH = "0000000000000000000000000000000000000000000000000000000000000000";

    private final JdbcTemplate jdbc;
    private final BidSealCryptoService crypto;
    private final ObjectMapper objectMapper;
    private final Object chainLock = new Object();

    public AuditService(JdbcTemplate jdbc, BidSealCryptoService crypto, ObjectMapper objectMapper) {
        this.jdbc = jdbc;
        this.crypto = crypto;
        this.objectMapper = objectMapper;
    }

    public void log(AuthUser actor, String action, String entityType, Object entityId, String ip, Object metadata) {
        logRaw(
                actor != null ? actor.id() : null,
                actor != null ? actor.email() : "anonymous",
                actor != null ? actor.role() : "SYSTEM",
                action,
                entityType,
                entityId != null ? String.valueOf(entityId) : null,
                ip != null ? ip : "internal",
                metadata
        );
    }

    public void logRaw(Long actorId, String actorEmail, String actorRole, String action,
                       String entityType, String entityId, String ip, Object metadata) {
        synchronized (chainLock) {
            List<String> lastHashes = jdbc.query(
                    "SELECT entry_hash FROM audit_logs ORDER BY id DESC LIMIT 1",
                    (rs, i) -> rs.getString("entry_hash")
            );
            String prevHash = lastHashes.isEmpty() ? GENESIS_HASH : lastHashes.getFirst();

            String metaJson = null;
            if (metadata != null) {
                try {
                    metaJson = metadata instanceof String s ? s : objectMapper.writeValueAsString(metadata);
                } catch (Exception e) {
                    metaJson = "{}";
                }
            }

            String canonical = String.join("|",
                    prevHash,
                    actorId == null ? "" : String.valueOf(actorId),
                    actorEmail == null ? "" : actorEmail,
                    actorRole == null ? "" : actorRole,
                    action,
                    entityType == null ? "" : entityType,
                    entityId == null ? "" : entityId,
                    metaJson == null ? "" : metaJson
            );
            String entryHash = crypto.sha256Hex(canonical);

            jdbc.update(
                    """
                    INSERT INTO audit_logs
                        (actor_user_id, actor_email, actor_role, action, entity_type, entity_id, ip_address, metadata_json, prev_hash, entry_hash)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    actorId, actorEmail, actorRole, action, entityType, entityId, ip, metaJson, prevHash, entryHash
            );
        }
    }

    public Map<String, Object> verifyChainIntegrity() {
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT id, actor_user_id, actor_email, actor_role, action, entity_type, entity_id, metadata_json, prev_hash, entry_hash FROM audit_logs ORDER BY id ASC"
        );
        String expectedPrev = GENESIS_HASH;
        int checked = 0;
        Long brokenAtId = null;

        for (Map<String, Object> row : rows) {
            checked++;
            String storedPrev = str(row.get("prev_hash"));
            String storedHash = str(row.get("entry_hash"));
            if (!expectedPrev.equals(storedPrev)) {
                brokenAtId = ((Number) row.get("id")).longValue();
                break;
            }
            String canonical = String.join("|",
                    storedPrev,
                    row.get("actor_user_id") == null ? "" : String.valueOf(row.get("actor_user_id")),
                    str(row.get("actor_email")),
                    str(row.get("actor_role")),
                    str(row.get("action")),
                    str(row.get("entity_type")),
                    str(row.get("entity_id")),
                    str(row.get("metadata_json"))
            );
            String computed = crypto.sha256Hex(canonical);
            if (!computed.equals(storedHash)) {
                brokenAtId = ((Number) row.get("id")).longValue();
                break;
            }
            expectedPrev = storedHash;
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("valid", brokenAtId == null);
        result.put("totalEntries", rows.size());
        result.put("checkedEntries", checked);
        result.put("brokenAtId", brokenAtId);
        result.put("latestHash", expectedPrev);
        return result;
    }

    private String str(Object o) {
        return o == null ? "" : String.valueOf(o);
    }
}
