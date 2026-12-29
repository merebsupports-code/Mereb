package et.addisbridge.service;

import et.addisbridge.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

@Service
public class NotificationService {
    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);
    private final JdbcTemplate jdbc;
    private final AppProperties properties;
    private final HttpClient httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build();

    public NotificationService(JdbcTemplate jdbc, AppProperties properties) {
        this.jdbc = jdbc;
        this.properties = properties;
    }

    public void notifyUser(Long userId, String category, String title, String message, String linkHash) {
        if (userId == null) return;
        jdbc.update(
                "INSERT INTO notifications (user_id, category, title, message, link_hash, is_read) VALUES (?, ?, ?, ?, ?, FALSE)",
                userId, category, title, message, linkHash
        );
        dispatchWebhookIfConfigured(userId, category, title, message);
    }

    public void notifyRole(String role, String category, String title, String message, String linkHash) {
        var ids = jdbc.queryForList("SELECT id FROM users WHERE role = ? AND is_active = TRUE", Long.class, role);
        for (Long id : ids) {
            notifyUser(id, category, title, message, linkHash);
        }
    }

    private void dispatchWebhookIfConfigured(Long userId, String category, String title, String message) {
        String url = properties.getNotificationWebhookUrl();
        if (url == null || url.isBlank()) return;
        try {
            String safeTitle = title.replace("\"", "'");
            String safeMsg = message.replace("\"", "'");
            String json = "{\"userId\":" + userId + ",\"category\":\"" + category + "\",\"title\":\"" + safeTitle + "\",\"message\":\"" + safeMsg + "\"}";
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(3))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json))
                    .build();
            httpClient.sendAsync(req, HttpResponse.BodyHandlers.discarding());
        } catch (Exception e) {
            log.debug("Optional notification webhook skipped: {}", e.getMessage());
        }
    }
}
