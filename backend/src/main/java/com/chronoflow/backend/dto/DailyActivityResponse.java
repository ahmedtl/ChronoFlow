package com.chronoflow.backend.dto;

import java.time.LocalDate;

/** One calendar day of the user's tracked activity, in their time zone. */
public record DailyActivityResponse(
        LocalDate date,
        long totalTimeMs,
        int taskCount
) {
}
