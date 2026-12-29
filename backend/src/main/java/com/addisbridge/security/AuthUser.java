package com.addisbridge.security;

import java.security.Principal;

public record AuthUser(Long id, String email, String role, String jti) implements Principal {
    @Override public String getName() { return email; }
    public boolean isAny(String... roles) {
        for (String r : roles) if (r.equals(role)) return true;
        return false;
    }
}
