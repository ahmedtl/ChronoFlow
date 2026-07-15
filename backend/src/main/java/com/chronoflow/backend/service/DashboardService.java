package com.chronoflow.backend.service;

import com.chronoflow.backend.dto.DailyActivityResponse;
import com.chronoflow.backend.exception.InvalidTimeZoneException;
import com.chronoflow.backend.model.Task;
import com.chronoflow.backend.model.User;
import com.chronoflow.backend.repository.TaskRepository;
import com.chronoflow.backend.repository.UserRepository;
import org.springframework.stereotype.Service;

import java.time.DateTimeException;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

@Service
public class DashboardService {

    static final int ACTIVITY_MONTHS = 12;

    private final TaskRepository taskRepository;
    private final UserRepository userRepository;

    public DashboardService(TaskRepository taskRepository, UserRepository userRepository) {
        this.taskRepository = taskRepository;
        this.userRepository = userRepository;
    }

    /**
     * The authenticated user's tracked time and task count per calendar day
     * over the last 12 months, aggregated in the given time zone (falling
     * back to the user's preferred time zone, then UTC). A task counts
     * fully towards the day it started; a running task counts up to now.
     * Days without activity are omitted.
     */
    public List<DailyActivityResponse> getDailyActivity(String email, String timeZone) {
        User user = getUser(email);
        ZoneId zone = resolveZone(timeZone, user);

        Instant now = Instant.now();
        Instant from = ZonedDateTime.now(zone)
                .minusMonths(ACTIVITY_MONTHS)
                .toLocalDate()
                .atStartOfDay(zone)
                .toInstant();

        Map<LocalDate, long[]> byDay = new TreeMap<>();
        for (Task task : taskRepository.findByUserIdAndStartTimeGreaterThanEqual(user.getId(), from)) {
            LocalDate day = task.getStartTime().atZone(zone).toLocalDate();
            Instant end = task.getEndTime() != null ? task.getEndTime() : now;
            long durationMs = Math.max(0, Duration.between(task.getStartTime(), end).toMillis());

            long[] totalAndCount = byDay.computeIfAbsent(day, d -> new long[2]);
            totalAndCount[0] += durationMs;
            totalAndCount[1]++;
        }

        return byDay.entrySet().stream()
                .map(entry -> new DailyActivityResponse(
                        entry.getKey(), entry.getValue()[0], (int) entry.getValue()[1]))
                .toList();
    }

    private ZoneId resolveZone(String timeZone, User user) {
        String zone = timeZone != null && !timeZone.isBlank()
                ? timeZone
                : user.getPreferredTimeZone();
        if (zone == null) {
            return ZoneOffset.UTC;
        }
        try {
            return ZoneId.of(zone);
        } catch (DateTimeException e) {
            throw new InvalidTimeZoneException("Unknown time zone");
        }
    }

    private User getUser(String email) {
        return userRepository.findByEmail(email).orElseThrow();
    }
}
