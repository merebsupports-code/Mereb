package et.addisbridge.security;

import java.security.Principal;

public record AuthUser(
        long id,
        String email,
        String fullName,
        String role,
        String organizationName,
        String organizationType,
        String verificationStatus,
        String tokenJti
) implements Principal {
    @Override
    public String getName() {
        return email;
    }

    public boolean hasRole(String... roles) {
        for (String r : roles) {
            if (r.equalsIgnoreCase(role)) return true;
        }
        return false;
    }
}
