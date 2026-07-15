package com.chronoflow.backend.dto;

public record ProjectStatsResponse(
        long totalTrackedTimeMs,
        int taskCount
) {
}
