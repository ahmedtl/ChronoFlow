package com.chronoflow.backend.controller;

import com.chronoflow.backend.dto.NotificationResponse;
import com.chronoflow.backend.exception.NotificationNotFoundException;
import com.chronoflow.backend.repository.UserRepository;
import com.chronoflow.backend.service.JwtService;
import com.chronoflow.backend.service.NotificationService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.security.Principal;
import java.time.Instant;
import java.util.List;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(NotificationController.class)
@AutoConfigureMockMvc(addFilters = false)
class NotificationControllerTest {

    private static final Principal PRINCIPAL =
            new UsernamePasswordAuthenticationToken("john@example.com", null);

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private NotificationService notificationService;

    @MockitoBean
    private JwtService jwtService;

    @MockitoBean
    private UserRepository userRepository;

    private NotificationResponse notification(Long id, boolean isRead) {
        return new NotificationResponse(
                id, 1L, "You have been added to the project \"University\"",
                isRead, Instant.parse("2026-07-06T10:00:00Z"));
    }

    @Test
    void getNotifications_returns200WithTheUsersNotifications() throws Exception {
        when(notificationService.getNotifications("john@example.com"))
                .thenReturn(List.of(notification(2L, false), notification(1L, true)));

        mockMvc.perform(get("/api/notifications").principal(PRINCIPAL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].id").value(2))
                .andExpect(jsonPath("$[0].projectId").value(1))
                .andExpect(jsonPath("$[0].message")
                        .value("You have been added to the project \"University\""))
                .andExpect(jsonPath("$[0].isRead").value(false))
                .andExpect(jsonPath("$[0].createdAt").value("2026-07-06T10:00:00Z"))
                .andExpect(jsonPath("$[1].isRead").value(true));
    }

    @Test
    void markAsRead_returns200WithTheUpdatedNotification() throws Exception {
        when(notificationService.markAsRead("john@example.com", 2L))
                .thenReturn(notification(2L, true));

        mockMvc.perform(put("/api/notifications/2/read").principal(PRINCIPAL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(2))
                .andExpect(jsonPath("$.isRead").value(true));
    }

    @Test
    void markAsRead_returns404_whenNotificationDoesNotBelongToTheUser() throws Exception {
        when(notificationService.markAsRead("john@example.com", 99L))
                .thenThrow(new NotificationNotFoundException("Notification not found"));

        mockMvc.perform(put("/api/notifications/99/read").principal(PRINCIPAL))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errors.notification").value("Notification not found"));
    }
}
