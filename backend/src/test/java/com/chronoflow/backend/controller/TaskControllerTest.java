package com.chronoflow.backend.controller;

import com.chronoflow.backend.dto.MemberTimeResponse;
import com.chronoflow.backend.dto.PagedTasksResponse;
import com.chronoflow.backend.dto.TaskRequest;
import com.chronoflow.backend.dto.TaskResponse;
import com.chronoflow.backend.exception.InvalidTaskProjectException;
import com.chronoflow.backend.exception.InvalidTaskTimeException;
import com.chronoflow.backend.exception.TaskAccessDeniedException;
import com.chronoflow.backend.exception.TaskNotFoundException;
import com.chronoflow.backend.repository.UserRepository;
import com.chronoflow.backend.service.JwtService;
import com.chronoflow.backend.service.TaskService;
import tools.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.security.Principal;
import java.time.Instant;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(TaskController.class)
@AutoConfigureMockMvc(addFilters = false)
class TaskControllerTest {

    private static final Principal PRINCIPAL =
            new UsernamePasswordAuthenticationToken("john@example.com", null);
    private static final Instant START = Instant.parse("2026-07-04T09:00:00Z");
    private static final Instant END = Instant.parse("2026-07-04T10:00:00Z");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private TaskService taskService;

    @MockitoBean
    private JwtService jwtService;

    @MockitoBean
    private UserRepository userRepository;

    @Test
    void create_returns201WithTask() throws Exception {
        when(taskService.create(eq("john@example.com"), any(TaskRequest.class)))
                .thenReturn(new TaskResponse(1L, "Write report", START, END, List.of(5L), 1L));

        mockMvc.perform(post("/api/tasks")
                        .principal(PRINCIPAL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new TaskRequest("Write report", START, END, List.of(5L)))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.name").value("Write report"))
                .andExpect(jsonPath("$.projectIds[0]").value(5));
    }

    @Test
    void create_returns400_whenNameIsBlank() throws Exception {
        mockMvc.perform(post("/api/tasks")
                        .principal(PRINCIPAL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new TaskRequest("  ", START, END, null))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.name").value("Task name is required"));
    }

    @Test
    void create_returns400_whenStartTimeIsMissing() throws Exception {
        mockMvc.perform(post("/api/tasks")
                        .principal(PRINCIPAL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new TaskRequest("Write report", null, null, null))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.startTime").value("Start time is required"));
    }

    @Test
    void create_returns400_whenEndTimeIsBeforeStartTime() throws Exception {
        when(taskService.create(eq("john@example.com"), any(TaskRequest.class)))
                .thenThrow(new InvalidTaskTimeException("End time must not be before start time"));

        mockMvc.perform(post("/api/tasks")
                        .principal(PRINCIPAL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new TaskRequest("Write report", END, START, null))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.endTime").value("End time must not be before start time"));
    }

    @Test
    void create_returns400_whenAProjectIsNotOwned() throws Exception {
        when(taskService.create(eq("john@example.com"), any(TaskRequest.class)))
                .thenThrow(new InvalidTaskProjectException("One or more projects were not found"));

        mockMvc.perform(post("/api/tasks")
                        .principal(PRINCIPAL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new TaskRequest("Write report", START, END, List.of(99L)))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.projectIds").value("One or more projects were not found"));
    }

    @Test
    void getAll_returns200WithTasks() throws Exception {
        when(taskService.getAll("john@example.com"))
                .thenReturn(List.of(
                        new TaskResponse(1L, "Write report", START, END, List.of(5L), 1L),
                        new TaskResponse(2L, "Focus session", START, null, List.of(), 1L)
                ));

        mockMvc.perform(get("/api/tasks").principal(PRINCIPAL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[1].endTime").isEmpty());
    }

    @Test
    void getAll_returnsOnlyOwnTasks_whenScopeIsOwn() throws Exception {
        when(taskService.getOwn("john@example.com"))
                .thenReturn(List.of(
                        new TaskResponse(1L, "Write report", START, END, List.of(5L), 1L)
                ));

        mockMvc.perform(get("/api/tasks").param("scope", "own").principal(PRINCIPAL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].userId").value(1));

        verify(taskService, never()).getAll(any());
    }

    @Test
    void getPage_returns200WithPagedTasksAndMetadata() throws Exception {
        when(taskService.getTasksPage(
                eq("john@example.com"), eq("own"), isNull(), isNull(), isNull(), isNull(), eq(0), eq(6)))
                .thenReturn(new PagedTasksResponse(
                        List.of(new TaskResponse(1L, "Write report", START, END, List.of(5L), 1L)),
                        0, 6, 1, 1, true, true, 3_600_000L,
                        List.of(new MemberTimeResponse(1L, 3_600_000L))));

        mockMvc.perform(get("/api/tasks/page").param("scope", "own").principal(PRINCIPAL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].id").value(1))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.totalPages").value(1))
                .andExpect(jsonPath("$.totalTrackedTimeMs").value(3600000))
                .andExpect(jsonPath("$.memberTotals[0].userId").value(1));
    }

    @Test
    void getRunning_returns200WithTheRunningTask() throws Exception {
        when(taskService.getRunningTask("john@example.com"))
                .thenReturn(new TaskResponse(2L, "Focus session", START, null, List.of(), 1L));

        mockMvc.perform(get("/api/tasks/running").principal(PRINCIPAL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(2))
                .andExpect(jsonPath("$.endTime").isEmpty());
    }

    @Test
    void getRunning_returns204_whenNothingRunning() throws Exception {
        when(taskService.getRunningTask("john@example.com")).thenReturn(null);

        mockMvc.perform(get("/api/tasks/running").principal(PRINCIPAL))
                .andExpect(status().isNoContent());
    }

    @Test
    void getById_returns404_whenTaskNotFound() throws Exception {
        when(taskService.getById("john@example.com", 1L))
                .thenThrow(new TaskNotFoundException("Task not found"));

        mockMvc.perform(get("/api/tasks/1").principal(PRINCIPAL))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errors.task").value("Task not found"));
    }

    @Test
    void update_returns200WithUpdatedTask() throws Exception {
        when(taskService.update(eq("john@example.com"), eq(1L), any(TaskRequest.class)))
                .thenReturn(new TaskResponse(1L, "Write final report", START, END, List.of(6L), 1L));

        mockMvc.perform(put("/api/tasks/1")
                        .principal(PRINCIPAL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new TaskRequest("Write final report", START, END, List.of(6L)))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Write final report"))
                .andExpect(jsonPath("$.projectIds[0]").value(6));
    }

    @Test
    void update_returns403_whenTaskBelongsToAnotherUser() throws Exception {
        when(taskService.update(eq("john@example.com"), eq(1L), any(TaskRequest.class)))
                .thenThrow(new TaskAccessDeniedException("You can only modify your own tasks"));

        mockMvc.perform(put("/api/tasks/1")
                        .principal(PRINCIPAL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new TaskRequest("Hijacked", START, END, null))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.task").value("You can only modify your own tasks"));
    }

    @Test
    void delete_returns204() throws Exception {
        mockMvc.perform(delete("/api/tasks/1").principal(PRINCIPAL))
                .andExpect(status().isNoContent());

        verify(taskService).delete("john@example.com", 1L);
    }

    @Test
    void delete_returns404_whenTaskNotFound() throws Exception {
        doThrow(new TaskNotFoundException("Task not found"))
                .when(taskService).delete("john@example.com", 1L);

        mockMvc.perform(delete("/api/tasks/1").principal(PRINCIPAL))
                .andExpect(status().isNotFound());
    }
}
