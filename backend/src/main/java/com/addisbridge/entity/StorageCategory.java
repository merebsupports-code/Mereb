package com.addisbridge.entity;

import java.util.Arrays;
import java.util.Optional;

public enum StorageCategory {
    DOCUMENTS("MEREB_STORAGE_DOCUMENTS", "Documents", "bi-file-earmark-text"),
    IMAGES("MEREB_STORAGE_IMAGES", "Images", "bi-file-earmark-image"),
    VIDEOS("MEREB_STORAGE_VIDEOS", "Videos", "bi-file-earmark-play"),
    BACKUPS("MEREB_STORAGE_BACKUPS", "Backups", "bi-archive"),
    CV("MEREB_STORAGE_CV", "CV & Resumes", "bi-file-earmark-person"),
    TENDERS("MEREB_STORAGE_TENDERS", "Tenders", "bi-file-earmark-ruled"),
    MISC("MEREB_STORAGE_MISC", "Miscellaneous", "bi-folder");

    private final String channelName;
    private final String displayName;
    private final String icon;

    StorageCategory(String channelName, String displayName, String icon) {
        this.channelName = channelName;
        this.displayName = displayName;
        this.icon = icon;
    }

    public String getChannelName() { return channelName; }
    public String getDisplayName() { return displayName; }
    public String getIcon() { return icon; }

    public static Optional<StorageCategory> fromString(String raw) {
        if (raw == null || raw.isBlank()) return Optional.empty();
        String norm = raw.trim().toUpperCase();
        return Arrays.stream(values())
                .filter(c -> c.name().equals(norm) || c.channelName.equals(norm))
                .findFirst();
    }
}
