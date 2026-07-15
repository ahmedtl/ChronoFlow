package com.chronoflow.backend.dto;

import java.time.Instant;

public record ChatMessageResponse(
        Long id,
        String message,
        Long projectId,
        Long senderId,
        String senderFirstName,
        String senderLastName,
        Instant createdAt
) {
}
