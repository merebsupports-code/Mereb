package et.addisbridge.controller;

import et.addisbridge.security.AuthSupport;
import et.addisbridge.security.AuthUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@Tag(name = "Notifications & Saved Items", description = "In-app notifications center and user bookmarks")
public class NotificationsAndSavedController {
    private final JdbcTemplate jdbc;

    public NotificationsAndSavedController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping("/notifications")
    @Operation(summary = "Get notifications for the authenticated user")
    public Map<String, Object> notifications() {
        AuthUser user = AuthSupport.requireUser();
        List<Map<String, Object>> items = jdbc.queryForList(
                "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50", user.id());
        Long unread = jdbc.queryForObject(
                "SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = FALSE", Long.class, user.id());
        return Map.of("items", items, "unreadCount", unread == null ? 0 : unread);
    }

    @PatchMapping("/notifications/{id}/read")
    @Operation(summary = "Mark one notification as read")
    public Map<String, Object> markRead(@PathVariable long id) {
        AuthUser user = AuthSupport.requireUser();
        jdbc.update("UPDATE notifications SET is_read = TRUE WHERE id = ? AND user_id = ?", id, user.id());
        return Map.of("read", true);
    }

    @PostMapping("/notifications/read-all")
    @Operation(summary = "Mark all notifications as read")
    public Map<String, Object> markAllRead() {
        AuthUser user = AuthSupport.requireUser();
        int n = jdbc.update("UPDATE notifications SET is_read = TRUE WHERE user_id = ? AND is_read = FALSE", user.id());
        return Map.of("updated", n);
    }

    @GetMapping("/saved")
    @Operation(summary = "List saved jobs and tenders for current user")
    public Map<String, Object> saved() {
        AuthUser user = AuthSupport.requireUser();
        List<Map<String, Object>> jobs = jdbc.queryForList(
                """
                SELECT j.*, c.name AS category_name, s.created_at AS saved_at
                FROM saved_items s JOIN jobs j ON j.id = s.item_id
                LEFT JOIN categories c ON c.id = j.category_id
                WHERE s.user_id = ? AND s.item_type = 'JOB'
                ORDER BY s.created_at DESC
                """, user.id());
        List<Map<String, Object>> tenders = jdbc.queryForList(
                """
                SELECT t.id, t.reference_code, t.title, t.entity_display, t.procurement_type, t.region,
                       t.estimated_budget_etb, t.submission_deadline, t.status, t.is_sealed,
                       c.name AS category_name, s.created_at AS saved_at
                FROM saved_items s JOIN tenders t ON t.id = s.item_id
                LEFT JOIN categories c ON c.id = t.category_id
                WHERE s.user_id = ? AND s.item_type = 'TENDER'
                ORDER BY s.created_at DESC
                """, user.id());
        return Map.of("jobs", jobs, "tenders", tenders);
    }
}
