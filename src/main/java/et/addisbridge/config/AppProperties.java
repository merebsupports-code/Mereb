package et.addisbridge.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConfigurationProperties(prefix = "app")
public class AppProperties {
    private String name = "AddisBridge";
    private String defaultCurrency = "ETB";
    private String jwtSecret;
    private String sealMasterKey;
    private long jwtExpiresSeconds = 86400;
    private String uploadDir = "./uploads";
    private String backupDir = "./backups";
    private String corsAllowedOrigins = "http://localhost:8080";
    private boolean seedDemoData = true;
    private String notificationWebhookUrl = "";
    private int rateLimitAuthPerMinute = 40;
    private int rateLimitApiPerMinute = 300;

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getDefaultCurrency() { return defaultCurrency; }
    public void setDefaultCurrency(String defaultCurrency) { this.defaultCurrency = defaultCurrency; }

    public String getJwtSecret() { return jwtSecret; }
    public void setJwtSecret(String jwtSecret) { this.jwtSecret = jwtSecret; }

    public String getSealMasterKey() { return sealMasterKey; }
    public void setSealMasterKey(String sealMasterKey) { this.sealMasterKey = sealMasterKey; }

    public long getJwtExpiresSeconds() { return jwtExpiresSeconds; }
    public void setJwtExpiresSeconds(long jwtExpiresSeconds) { this.jwtExpiresSeconds = jwtExpiresSeconds; }

    public String getUploadDir() { return uploadDir; }
    public void setUploadDir(String uploadDir) { this.uploadDir = uploadDir; }

    public String getBackupDir() { return backupDir; }
    public void setBackupDir(String backupDir) { this.backupDir = backupDir; }

    public String getCorsAllowedOrigins() { return corsAllowedOrigins; }
    public void setCorsAllowedOrigins(String corsAllowedOrigins) { this.corsAllowedOrigins = corsAllowedOrigins; }

    public boolean isSeedDemoData() { return seedDemoData; }
    public void setSeedDemoData(boolean seedDemoData) { this.seedDemoData = seedDemoData; }

    public String getNotificationWebhookUrl() { return notificationWebhookUrl; }
    public void setNotificationWebhookUrl(String notificationWebhookUrl) { this.notificationWebhookUrl = notificationWebhookUrl; }

    public int getRateLimitAuthPerMinute() { return rateLimitAuthPerMinute; }
    public void setRateLimitAuthPerMinute(int rateLimitAuthPerMinute) { this.rateLimitAuthPerMinute = rateLimitAuthPerMinute; }

    public int getRateLimitApiPerMinute() { return rateLimitApiPerMinute; }
    public void setRateLimitApiPerMinute(int rateLimitApiPerMinute) { this.rateLimitApiPerMinute = rateLimitApiPerMinute; }
}
