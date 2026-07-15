package com.chronoflow.backend.dto;

import java.time.Instant;

public record NotificationResponse(
        Long id,
        Long projectId,
        String message,
        boolean isRead,
        Instant createdAt
) {
}
