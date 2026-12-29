package com.addisbridge.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;

@Service
public class CryptoService {
    private final byte[] jwtKey;
    private final byte[] sealKey;
    private final ObjectMapper om;
    private final SecureRandom random = new SecureRandom();

    public record SealedBid(String ciphertext, String iv, String tag, String hash) {}
    public record JwtClaims(Long userId, String email, String role, String jti, Instant expiresAt) {}

    public CryptoService(@Value("${app.jwt-secret}") String jwtSecret,
                         @Value("${app.seal-secret}") String sealSecret,
                         ObjectMapper om) {
        this.jwtKey = sha256Bytes(jwtSecret.getBytes(StandardCharsets.UTF_8));
        this.sealKey = sha256Bytes(sealSecret.getBytes(StandardCharsets.UTF_8));
        this.om = om;
    }

    public String sha256(String input) {
        return HexFormat.of().formatHex(sha256Bytes(String.valueOf(input).getBytes(StandardCharsets.UTF_8)));
    }

    public SealedBid sealBid(Long tenderId, String canonicalJson) {
        try {
            byte[] iv = new byte[12];
            random.nextBytes(iv);
            byte[] key = deriveKey("tender-seal|" + tenderId);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, iv));
            byte[] out = cipher.doFinal(canonicalJson.getBytes(StandardCharsets.UTF_8));
            byte[] ct = Arrays.copyOfRange(out, 0, out.length - 16);
            byte[] tag = Arrays.copyOfRange(out, out.length - 16, out.length);
            return new SealedBid(
                    Base64.getEncoder().encodeToString(ct),
                    Base64.getEncoder().encodeToString(iv),
                    Base64.getEncoder().encodeToString(tag),
                    sha256(canonicalJson)
            );
        } catch (Exception e) { throw new IllegalStateException("Encryption failed", e); }
    }

    public String unsealBid(Long tenderId, String ctB64, String ivB64, String tagB64) {
        try {
            byte[] ct = Base64.getDecoder().decode(ctB64);
            byte[] iv = Base64.getDecoder().decode(ivB64);
            byte[] tag = Base64.getDecoder().decode(tagB64);
            byte[] combined = new byte[ct.length + tag.length];
            System.arraycopy(ct, 0, combined, 0, ct.length);
            System.arraycopy(tag, 0, combined, ct.length, tag.length);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(deriveKey("tender-seal|" + tenderId), "AES"), new GCMParameterSpec(128, iv));
            return new String(cipher.doFinal(combined), StandardCharsets.UTF_8);
        } catch (Exception e) { throw new IllegalStateException("Decryption failed — bid may be tampered", e); }
    }

    public JwtClaims issueJwt(Long userId, String email, String role) {
        Instant exp = Instant.now().plusSeconds(86400);
        return new JwtClaims(userId, email, role, UUID.randomUUID().toString(), exp);
    }

    public String signJwt(JwtClaims c) {
        try {
            String h = b64(om.writeValueAsBytes(Map.of("alg", "HS256", "typ", "JWT")));
            String p = b64(om.writeValueAsBytes(Map.of(
                    "sub", String.valueOf(c.userId()), "email", c.email(),
                    "role", c.role(), "jti", c.jti(), "exp", c.expiresAt().getEpochSecond()
            )));
            String sig = b64(hmac(jwtKey, h + "." + p));
            return h + "." + p + "." + sig;
        } catch (Exception e) { throw new IllegalStateException("JWT error", e); }
    }

    @SuppressWarnings("unchecked")
    public JwtClaims verifyJwt(String token) {
        try {
            String[] parts = token.split("\\.");
            if (parts.length != 3) return null;
            byte[] expected = hmac(jwtKey, parts[0] + "." + parts[1]);
            if (!MessageDigest.isEqual(expected, Base64.getUrlDecoder().decode(parts[2]))) return null;
            Map<String, Object> m = om.readValue(Base64.getUrlDecoder().decode(parts[1]), Map.class);
            Instant exp = Instant.ofEpochSecond(((Number) m.get("exp")).longValue());
            if (exp.isBefore(Instant.now())) return null;
            return new JwtClaims(Long.parseLong(String.valueOf(m.get("sub"))), String.valueOf(m.get("email")),
                    String.valueOf(m.get("role")), String.valueOf(m.get("jti")), exp);
        } catch (Exception e) { return null; }
    }

    public String randomDigits(int len) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < len; i++) sb.append(random.nextInt(10));
        return sb.toString();
    }

    private byte[] deriveKey(String info) throws Exception { return hmac(sealKey, info); }
    private byte[] hmac(byte[] key, String input) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(key, "HmacSHA256"));
        return mac.doFinal(input.getBytes(StandardCharsets.UTF_8));
    }
    private byte[] sha256Bytes(byte[] bytes) {
        try { return MessageDigest.getInstance("SHA-256").digest(bytes); }
        catch (Exception e) { throw new IllegalStateException(e); }
    }
    private String b64(byte[] b) { return Base64.getUrlEncoder().withoutPadding().encodeToString(b); }
}
