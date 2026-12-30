package com.addisbridge.controller;

import com.addisbridge.entity.CloudApiKey;
import com.addisbridge.exception.GlobalExceptionHandler.ApiException;
import com.addisbridge.repository.CloudApiKeyRepository;
import com.addisbridge.security.AuthUser;
import com.addisbridge.security.CryptoService;
import com.addisbridge.service.PlatformService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.security.SecureRandom;
import java.util.*;

@RestController
@RequestMapping("/api/admin/cloud-keys")
public class CloudApiKeyController {
    private final CloudApiKeyRepository keyRepo;
    private final CryptoService crypto;
    private final PlatformService platform;
    private final SecureRandom random = new SecureRandom();

    public CloudApiKeyController(CloudApiKeyRepository keyRepo, CryptoService crypto, PlatformService platform) {
        this.keyRepo = keyRepo; this.crypto = crypto; this.platform = platform;
    }

    @GetMapping
    public List<Map<String, Object>> list() {
        return keyRepo.findAllByOrderByCreatedAtDesc().stream().map(this::dto).toList();
    }

    @PostMapping
    public Map<String, Object> generate(@RequestBody Map<String, Object> body, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        String name = String.valueOf(body.getOrDefault("projectName", "")).trim();
        if (name.length() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Project name is required (min 2 chars).");
        }
        String scopes = normalizeScopes(String.valueOf(body.getOrDefault("scopes", "READ,WRITE,DELETE")));
        String cats = String.valueOf(body.getOrDefault("allowedCategories", "ALL")).trim().toUpperCase(Locale.ROOT);
        if (cats.isBlank()) cats = "ALL";

        byte[] rawBytes = new byte[20];
        random.nextBytes(rawBytes);
        String rawKey = "mc_live_" + HexFormat.of().formatHex(rawBytes);
        String prefix = rawKey.substring(0, 14) + "…";

        CloudApiKey k = new CloudApiKey();
        k.setProjectName(name);
        k.setKeyPrefix(prefix);
        k.setKeyHash(crypto.sha256(rawKey));
        k.setScopes(scopes);
        k.setAllowedCategories(cats);
        k.setActive(true);
        k.setCreatedBy(au.email());
        k = keyRepo.save(k);

        platform.audit(au.email(), au.role(), "CLOUD_API_KEY_CREATED", "CLOUD_API_KEY", k.getId(), name + " (" + scopes + ")");
        Map<String, Object> res = new LinkedHashMap<>(dto(k));
        res.put("apiKey", rawKey); // Returned ONCE only
        res.put("headerName", "X-API-Key");
        return res;
    }

    @PatchMapping("/{id}/toggle")
    public Map<String, Object> toggle(@PathVariable Long id, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        CloudApiKey k = keyRepo.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "API key not found."));
        k.setActive(!k.isActive());
        keyRepo.save(k);
        platform.audit(au.email(), au.role(), k.isActive() ? "CLOUD_API_KEY_ENABLED" : "CLOUD_API_KEY_PAUSED", "CLOUD_API_KEY", id, k.getProjectName());
        return dto(k);
    }

    @DeleteMapping("/{id}")
    public Map<String, Object> revoke(@PathVariable Long id, Authentication auth) {
        AuthUser au = (AuthUser) auth.getPrincipal();
        CloudApiKey k = keyRepo.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "API key not found."));
        keyRepo.delete(k);
        platform.audit(au.email(), au.role(), "CLOUD_API_KEY_REVOKED", "CLOUD_API_KEY", id, k.getProjectName());
        return Map.of("deleted", true, "id", id);
    }

    private String normalizeScopes(String raw) {
        Set<String> allowed = Set.of("READ", "WRITE", "DELETE");
        List<String> out = new ArrayList<>();
        for (String part : raw.toUpperCase(Locale.ROOT).split(",")) {
            String s = part.trim();
            if (allowed.contains(s) && !out.contains(s)) out.add(s);
        }
        return out.isEmpty() ? "READ" : String.join(",", out);
    }

    private Map<String, Object> dto(CloudApiKey k) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", k.getId());
        m.put("projectName", k.getProjectName());
        m.put("keyPrefix", k.getKeyPrefix());
        m.put("scopes", k.getScopes());
        m.put("allowedCategories", k.getAllowedCategories());
        m.put("active", k.isActive());
        m.put("requestCount", k.getRequestCount());
        m.put("lastUsedAt", k.getLastUsedAt() == null ? "" : k.getLastUsedAt().toString());
        m.put("createdBy", Objects.toString(k.getCreatedBy(), ""));
        m.put("createdAt", k.getCreatedAt().toString());
        return m;
    }
}
