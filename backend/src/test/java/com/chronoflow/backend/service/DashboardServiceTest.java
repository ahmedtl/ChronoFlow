package com.chronoflow.backend.service;

import com.chronoflow.backend.dto.DailyActivityResponse;
import com.chronoflow.backend.exception.InvalidTimeZoneException;
import com.chronoflow.backend.model.Task;
import com.chronoflow.backend.model.User;
import com.chronoflow.backend.repository.TaskRepository;
import com.chronoflow.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.InjectMocks;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardServiceTest {

    private static final String EMAIL = "john@example.com";
    private static final Long USER_ID = 7L;

    @Mock
    private TaskRepository taskRepository;

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private DashboardService dashboardService;

    private User user;

    @BeforeEach
    void mockAuthenticatedUser() {
        user = new User();
        user.setId(USER_ID);
        user.setEmail(EMAIL);
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
    }

    private Task task(String start, String end) {
        Task task = new Task();
        task.setName("Task");
        task.setUser(user);
        task.setStartTime(Instant.parse(start));
        task.setEndTime(end == null ? null : Instant.parse(end));
        return task;
    }

    @Test
    void getDailyActivity_aggregatesTimeAndTaskCountByDay() {
        when(taskRepository.findByUserIdAndStartTimeGreaterThanEqual(eq(USER_ID), any()))
                .thenReturn(List.of(
                        task("2026-07-06T09:00:00Z", "2026-07-06T10:00:00Z"),
                        task("2026-07-06T14:00:00Z", "2026-07-06T18:42:00Z"),
                        task("2026-07-05T09:00:00Z", "2026-07-05T09:30:00Z")
                ));

        List<DailyActivityResponse> activity = dashboardService.getDailyActivity(EMAIL, "UTC");

        assertThat(activity).containsExactly(
                new DailyActivityResponse(LocalDate.parse("2026-07-05"), 30 * 60_000L, 1),
                new DailyActivityResponse(LocalDate.parse("2026-07-06"), (60 + 282) * 60_000L, 2)
        );
    }

    @Test
    void getDailyActivity_queriesOnlyTheAuthenticatedUsersTasks() {
        when(taskRepository.findByUserIdAndStartTimeGreaterThanEqual(eq(USER_ID), any()))
                .thenReturn(List.of());

        dashboardService.getDailyActivity(EMAIL, "UTC");

        verify(taskRepository).findByUserIdAndStartTimeGreaterThanEqual(eq(USER_ID), any());
    }

    @Test
    void getDailyActivity_groupsDaysInTheRequestedTimeZone() {
        // 23:30 UTC on Jul 6 is already Jul 7 in Tokyo (UTC+9)
        when(taskRepository.findByUserIdAndStartTimeGreaterThanEqual(eq(USER_ID), any()))
                .thenReturn(List.of(task("2026-07-06T23:30:00Z", "2026-07-07T00:30:00Z")));

        List<DailyActivityResponse> activity =
                dashboardService.getDailyActivity(EMAIL, "Asia/Tokyo");

        assertThat(activity).containsExactly(
                new DailyActivityResponse(LocalDate.parse("2026-07-07"), 3_600_000L, 1)
        );
    }

    @Test
    void getDailyActivity_fallsBackToTheUsersPreferredTimeZone() {
        user.setPreferredTimeZone("Asia/Tokyo");
        when(taskRepository.findByUserIdAndStartTimeGreaterThanEqual(eq(USER_ID), any()))
                .thenReturn(List.of(task("2026-07-06T23:30:00Z", "2026-07-07T00:30:00Z")));

        List<DailyActivityResponse> activity = dashboardService.getDailyActivity(EMAIL, null);

        assertThat(activity.get(0).date()).isEqualTo(LocalDate.parse("2026-07-07"));
    }

    @Test
    void getDailyActivity_countsARunningTaskUpToNow() {
        Instant start = Instant.now().minusSeconds(600);
        Task running = task(start.toString(), null);
        when(taskRepository.findByUserIdAndStartTimeGreaterThanEqual(eq(USER_ID), any()))
                .thenReturn(List.of(running));

        List<DailyActivityResponse> activity = dashboardService.getDailyActivity(EMAIL, "UTC");

        assertThat(activity).hasSize(1);
        assertThat(activity.get(0).totalTimeMs()).isBetween(600_000L, 660_000L);
        assertThat(activity.get(0).taskCount()).isEqualTo(1);
    }

    @Test
    void getDailyActivity_throws_forAnUnknownTimeZone() {
        assertThatThrownBy(() -> dashboardService.getDailyActivity(EMAIL, "Mars/Olympus"))
                .isInstanceOf(InvalidTimeZoneException.class);
    }
}
