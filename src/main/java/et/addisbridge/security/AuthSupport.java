package et.addisbridge.security;

import et.addisbridge.exception.ApiException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

public final class AuthSupport {
    private AuthSupport() {}

    public static AuthUser currentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof AuthUser user) {
            return user;
        }
        return null;
    }

    public static AuthUser requireUser() {
        AuthUser user = currentUser();
        if (user == null) {
            throw ApiException.unauthorized("Authentication required. Please sign in.");
        }
        return user;
    }

    public static AuthUser requireRoles(String... roles) {
        AuthUser user = requireUser();
        if (!user.hasRole(roles)) {
            throw ApiException.forbidden("Your role (" + user.role() + ") is not authorized for this action.");
        }
        return user;
    }
}
