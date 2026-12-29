package et.addisbridge.security;

import et.addisbridge.config.AppProperties;
import org.springframework.stereotype.Service;

import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;
import java.util.HexFormat;

/**
 * Cryptographic sealing vault for electronic bidding.
 * Uses HKDF-like HMAC-SHA256 per-tender key derivation + AES-256-GCM authenticated encryption
 * and SHA-256 tamper-evident commitment hashes.
 */
@Service
public class BidSealCryptoService {
    private static final String AES_GCM = "AES/GCM/NoPadding";
    private static final int IV_BYTES = 12;
    private static final int TAG_BITS = 128;
    private static final int TAG_BYTES = 16;

    private final byte[] masterKey;
    private final SecureRandom random = new SecureRandom();

    public record SealedPayload(String ciphertextB64, String ivB64, String authTagB64, String commitmentHashHex) {}

    public BidSealCryptoService(AppProperties properties) {
        String keyStr = properties.getSealMasterKey();
        if (keyStr == null || keyStr.isBlank()) {
            throw new IllegalStateException("Seal master key must be configured.");
        }
        this.masterKey = sha256Bytes(keyStr.getBytes(StandardCharsets.UTF_8));
    }

    public String generateNonceHex() {
        byte[] b = new byte[16];
        random.nextBytes(b);
        return HexFormat.of().formatHex(b);
    }

    public String sha256Hex(String input) {
        return HexFormat.of().formatHex(sha256Bytes(input.getBytes(StandardCharsets.UTF_8)));
    }

    public String sha256Hex(byte[] input) {
        return HexFormat.of().formatHex(sha256Bytes(input));
    }

    public SealedPayload seal(long tenderId, String sealNonce, String canonicalPayloadJson) {
        try {
            byte[] key = deriveTenderKey(tenderId, sealNonce);
            byte[] iv = new byte[IV_BYTES];
            random.nextBytes(iv);

            Cipher cipher = Cipher.getInstance(AES_GCM);
            cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(TAG_BITS, iv));
            cipher.updateAAD(("tender:" + tenderId + ":" + sealNonce).getBytes(StandardCharsets.UTF_8));

            byte[] encryptedWithTag = cipher.doFinal(canonicalPayloadJson.getBytes(StandardCharsets.UTF_8));
            int ctLen = encryptedWithTag.length - TAG_BYTES;
            byte[] ct = Arrays.copyOfRange(encryptedWithTag, 0, ctLen);
            byte[] tag = Arrays.copyOfRange(encryptedWithTag, ctLen, encryptedWithTag.length);

            String hash = sha256Hex(canonicalPayloadJson);
            return new SealedPayload(
                    Base64.getEncoder().encodeToString(ct),
                    Base64.getEncoder().encodeToString(iv),
                    Base64.getEncoder().encodeToString(tag),
                    hash
            );
        } catch (Exception e) {
            throw new IllegalStateException("Failed to cryptographically seal bid", e);
        }
    }

    public String unseal(long tenderId, String sealNonce, String ciphertextB64, String ivB64, String authTagB64) {
        try {
            byte[] key = deriveTenderKey(tenderId, sealNonce);
            byte[] ct = Base64.getDecoder().decode(ciphertextB64);
            byte[] iv = Base64.getDecoder().decode(ivB64);
            byte[] tag = Base64.getDecoder().decode(authTagB64);

            byte[] combined = new byte[ct.length + tag.length];
            System.arraycopy(ct, 0, combined, 0, ct.length);
            System.arraycopy(tag, 0, combined, ct.length, tag.length);

            Cipher cipher = Cipher.getInstance(AES_GCM);
            cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(TAG_BITS, iv));
            cipher.updateAAD(("tender:" + tenderId + ":" + sealNonce).getBytes(StandardCharsets.UTF_8));

            return new String(cipher.doFinal(combined), StandardCharsets.UTF_8);
        } catch (Exception e) {
            throw new IllegalStateException("Bid decryption/authentication failed — payload may be corrupted or tampered.", e);
        }
    }

    public boolean verifyHash(String canonicalPayloadJson, String expectedHexHash) {
        String actual = sha256Hex(canonicalPayloadJson);
        return MessageDigest.isEqual(
                actual.getBytes(StandardCharsets.UTF_8),
                expectedHexHash.toLowerCase().getBytes(StandardCharsets.UTF_8)
        );
    }

    private byte[] deriveTenderKey(long tenderId, String sealNonce) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(masterKey, "HmacSHA256"));
        String info = "addisbridge-bid-seal-v1|tender=" + tenderId + "|nonce=" + sealNonce;
        return mac.doFinal(info.getBytes(StandardCharsets.UTF_8));
    }

    private byte[] sha256Bytes(byte[] data) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(data);
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
