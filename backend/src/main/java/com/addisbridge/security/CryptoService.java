package com.addisbridge.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;

@Service
public class CryptoService {
    private static final String BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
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

    public String sha256Hex(byte[] bytes) {
        return HexFormat.of().formatHex(sha256Bytes(bytes == null ? new byte[0] : bytes));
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

    public byte[] encryptBytes(String purpose, byte[] data) {
        try {
            byte[] iv = new byte[12];
            random.nextBytes(iv);
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(deriveKey("sec|" + purpose), "AES"), new GCMParameterSpec(128, iv));
            byte[] ct = c.doFinal(data);
            byte[] out = new byte[12 + ct.length];
            System.arraycopy(iv, 0, out, 0, 12);
            System.arraycopy(ct, 0, out, 12, ct.length);
            return out;
        } catch (Exception e) { throw new IllegalStateException("AES encryption failed", e); }
    }

    public byte[] decryptBytes(String purpose, byte[] blob) {
        try {
            byte[] iv = Arrays.copyOfRange(blob, 0, 12);
            byte[] ct = Arrays.copyOfRange(blob, 12, blob.length);
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, new SecretKeySpec(deriveKey("sec|" + purpose), "AES"), new GCMParameterSpec(128, iv));
            return c.doFinal(ct);
        } catch (Exception e) { throw new IllegalStateException("AES decryption failed", e); }
    }

    public String encryptText(String purpose, String plain) {
        if (plain == null || plain.isEmpty()) return plain;
        return Base64.getEncoder().encodeToString(encryptBytes(purpose, plain.getBytes(StandardCharsets.UTF_8)));
    }

    public String decryptText(String purpose, String enc) {
        if (enc == null || enc.isEmpty()) return enc;
        return new String(decryptBytes(purpose, Base64.getDecoder().decode(enc)), StandardCharsets.UTF_8);
    }

    public String generateTotpSecret() {
        byte[] b = new byte[20];
        random.nextBytes(b);
        StringBuilder out = new StringBuilder();
        int buf = 0, bits = 0;
        for (byte x : b) {
            buf = (buf << 8) | (x & 0xFF);
            bits += 8;
            while (bits >= 5) { out.append(BASE32.charAt((buf >> (bits - 5)) & 31)); bits -= 5; }
        }
        if (bits > 0) out.append(BASE32.charAt((buf << (5 - bits)) & 31));
        return out.toString();
    }

    public String generateCurrentTotpCode(String secret) {
        return totpAt(b32Decode(secret), Instant.now().getEpochSecond() / 30L);
    }

    public boolean verifyTotpCode(String secret, String code) {
        if (secret == null || code == null) return false;
        String clean = code.replaceAll("\\s+", "");
        if (!clean.matches("\\d{6}")) return false;
        byte[] key = b32Decode(secret);
        long w = Instant.now().getEpochSecond() / 30L;
        for (long d = -1; d <= 1; d++) {
            String exp = totpAt(key, w + d);
            if (MessageDigest.isEqual(exp.getBytes(StandardCharsets.UTF_8), clean.getBytes(StandardCharsets.UTF_8))) return true;
        }
        return false;
    }

    private String totpAt(byte[] key, long counter) {
        try {
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(key, "HmacSHA1"));
            byte[] h = mac.doFinal(ByteBuffer.allocate(8).putLong(counter).array());
            int o = h[h.length - 1] & 0x0F;
            int n = ((h[o] & 0x7F) << 24) | ((h[o + 1] & 0xFF) << 16) | ((h[o + 2] & 0xFF) << 8) | (h[o + 3] & 0xFF);
            return String.format("%06d", n % 1_000_000);
        } catch (Exception e) { throw new IllegalStateException("TOTP error", e); }
    }

    private byte[] b32Decode(String s) {
        String c = s.toUpperCase().replaceAll("[^A-Z2-7]", "");
        int buf = 0, bits = 0, i = 0;
        byte[] out = new byte[c.length() * 5 / 8];
        for (char ch : c.toCharArray()) {
            int v = BASE32.indexOf(ch);
            if (v < 0) continue;
            buf = (buf << 5) | v; bits += 5;
            if (bits >= 8 && i < out.length) { out[i++] = (byte) ((buf >> (bits - 8)) & 0xFF); bits -= 8; }
        }
        return Arrays.copyOf(out, i);
    }

    public String maskEmail(String email) {
        if (email == null || !email.contains("@")) return "***";
        String[] p = email.split("@", 2);
        String l = p[0];
        return (l.length() <= 2 ? l.charAt(0) + "*" : l.substring(0, 2) + "***" + l.charAt(l.length() - 1)) + "@" + p[1];
    }

    public JwtClaims issueJwt(Long userId, String email, String role) {
        return issueJwt(userId, email, role, 24);
    }

    public JwtClaims issueJwt(Long userId, String email, String role, int ttlHours) {
        Instant exp = Instant.now().plusSeconds(Math.max(1, ttlHours) * 3600L);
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
            if ("mfa".equals(m.get("typ"))) return null;
            Instant exp = Instant.ofEpochSecond(((Number) m.get("exp")).longValue());
            if (exp.isBefore(Instant.now())) return null;
            return new JwtClaims(Long.parseLong(String.valueOf(m.get("sub"))), String.valueOf(m.get("email")),
                    String.valueOf(m.get("role")), String.valueOf(m.get("jti")), exp);
        } catch (Exception e) { return null; }
    }

    public String issueMfaToken(Long userId, String email) {
        try {
            long exp = Instant.now().plusSeconds(300).getEpochSecond();
            String h = b64(om.writeValueAsBytes(Map.of("alg", "HS256", "typ", "JWT")));
            String p = b64(om.writeValueAsBytes(Map.of("sub", String.valueOf(userId), "email", email, "typ", "mfa", "exp", exp)));
            return h + "." + p + "." + b64(hmac(jwtKey, h + "." + p));
        } catch (Exception e) { throw new IllegalStateException("MFA token error", e); }
    }

    @SuppressWarnings("unchecked")
    public Long verifyMfaToken(String token) {
        try {
            String[] parts = token.split("\\.");
            if (parts.length != 3) return null;
            byte[] expected = hmac(jwtKey, parts[0] + "." + parts[1]);
            if (!MessageDigest.isEqual(expected, Base64.getUrlDecoder().decode(parts[2]))) return null;
            Map<String, Object> m = om.readValue(Base64.getUrlDecoder().decode(parts[1]), Map.class);
            if (!"mfa".equals(m.get("typ")) || ((Number) m.get("exp")).longValue() < Instant.now().getEpochSecond()) return null;
            return Long.parseLong(String.valueOf(m.get("sub")));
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
