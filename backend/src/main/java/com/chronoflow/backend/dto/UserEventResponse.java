package com.chronoflow.backend.dto;

/**
 * Pushed to a user's personal events WebSocket topic when data visible to
 * them changes from the outside (a project shared with or deleted for
 * them, or tasks changed by another project member), so the frontend can
 * refresh instantly without a page reload.
 */
public record UserEventResponse(String type) {

    public static final String PROJECT_SHARED = "PROJECT_SHARED";
    public static final String PROJECT_DELETED = "PROJECT_DELETED";
    public static final String TASKS_CHANGED = "TASKS_CHANGED";
}
