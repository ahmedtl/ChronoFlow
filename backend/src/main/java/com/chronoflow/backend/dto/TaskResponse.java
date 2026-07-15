package com.chronoflow.backend.dto;

import java.time.Instant;
import java.util.List;

public record TaskResponse(
        Long id,
        String name,
        Instant startTime,
        Instant endTime,
        List<Long> projectIds,
        Long userId
) {
}
