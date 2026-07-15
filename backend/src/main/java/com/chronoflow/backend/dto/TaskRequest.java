package com.chronoflow.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.List;

public record TaskRequest(
        @NotBlank(message = "Task name is required")
        String name,

        @NotNull(message = "Start time is required")
        Instant startTime,

        Instant endTime,

        List<Long> projectIds
) {
}
