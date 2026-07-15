package com.chronoflow.backend.dto;

/** Total tracked time of a single project member over a filtered task set. */
public record MemberTimeResponse(
        Long userId,
        long totalTrackedTimeMs
) {
}
