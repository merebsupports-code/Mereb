package et.addisbridge.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import et.addisbridge.config.AppProperties;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@Service
public class JwtService {
    private static final String HMAC_ALG = "HmacSHA256";
    private final byte[] secretBytes;
    private final long expiresSeconds;
    private final ObjectMapper objectMapper;

    public record IssuedToken(String token, String jti, Instant expiresAt) {}
    public record VerifiedClaims(long userId, String email, String role, String jti, Instant expiresAt) {}

    public JwtService(AppProperties properties, ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        this.expiresSeconds = properties.getJwtExpiresSeconds();
        String secret = properties.getJwtSecret();
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException("JWT secret must be configured.");
        }
        this.secretBytes = secret.getBytes(StandardCharsets.UTF_8);
    }

    public IssuedToken issueToken(long userId, String email, String role) {
        Instant now = Instant.now();
        Instant exp = now.plusSeconds(expiresSeconds);
        String jti = UUID.randomUUID().toString();

        Map<String, Object> header = Map.of("alg", "HS256", "typ", "JWT");
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("sub", String.valueOf(userId));
        payload.put("email", email);
        payload.put("role", role);
        payload.put("jti", jti);
        payload.put("iat", now.getEpochSecond());
        payload.put("exp", exp.getEpochSecond());
        payload.put("iss", "addisbridge");

        try {
            String h = base64Url(objectMapper.writeValueAsBytes(header));
            String p = base64Url(objectMapper.writeValueAsBytes(payload));
            String signingInput = h + "." + p;
            String sig = base64Url(hmac(signingInput));
            return new IssuedToken(signingInput + "." + sig, jti, exp);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to issue JWT", e);
        }
    }

    @SuppressWarnings("unchecked")
    public VerifiedClaims verify(String token) {
        if (token == null || token.isBlank()) return null;
        String[] parts = token.split("\\.");
        if (parts.length != 3) return null;
        try {
            String signingInput = parts[0] + "." + parts[1];
            byte[] expected = hmac(signingInput);
            byte[] provided = Base64.getUrlDecoder().decode(parts[2]);
            if (!MessageDigest.isEqual(expected, provided)) {
                return null;
            }
            Map<String, Object> claims = objectMapper.readValue(Base64.getUrlDecoder().decode(parts[1]), Map.class);
            long expEpoch = ((Number) claims.get("exp")).longValue();
            Instant exp = Instant.ofEpochSecond(expEpoch);
            if (exp.isBefore(Instant.now())) {
                return null;
            }
            return new VerifiedClaims(
                    Long.parseLong(String.valueOf(claims.get("sub"))),
                    String.valueOf(claims.get("email")),
                    String.valueOf(claims.get("role")),
                    String.valueOf(claims.get("jti")),
                    exp
            );
        } catch (Exception e) {
            return null;
        }
    }

    private byte[] hmac(String input) throws Exception {
        Mac mac = Mac.getInstance(HMAC_ALG);
        mac.init(new SecretKeySpec(secretBytes, HMAC_ALG));
        return mac.doFinal(input.getBytes(StandardCharsets.UTF_8));
    }

    private String base64Url(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
