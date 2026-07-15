package com.chronoflow.backend.controller;

import com.chronoflow.backend.dto.ChatMessageResponse;
import com.chronoflow.backend.exception.ProjectAccessDeniedException;
import com.chronoflow.backend.exception.ProjectNotFoundException;
import com.chronoflow.backend.repository.UserRepository;
import com.chronoflow.backend.service.ChatMessageService;
import com.chronoflow.backend.service.JwtService;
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
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ChatController.class)
@AutoConfigureMockMvc(addFilters = false)
class ChatControllerTest {

    private static final Principal PRINCIPAL =
            new UsernamePasswordAuthenticationToken("john@example.com", null);

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private ChatMessageService chatMessageService;

    @MockitoBean
    private JwtService jwtService;

    @MockitoBean
    private UserRepository userRepository;

    private ChatMessageResponse message(Long id, String text) {
        return new ChatMessageResponse(
                id, text, 1L, 7L, "John", "Doe", Instant.parse("2026-07-06T10:00:00Z"));
    }

    @Test
    void getMessages_returns200WithMessages() throws Exception {
        when(chatMessageService.getMessages("john@example.com", 1L, null))
                .thenReturn(List.of(message(1L, "Hello"), message(2L, "Hi!")));

        mockMvc.perform(get("/api/projects/1/chat/messages").principal(PRINCIPAL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].id").value(1))
                .andExpect(jsonPath("$[0].message").value("Hello"))
                .andExpect(jsonPath("$[0].senderFirstName").value("John"))
                .andExpect(jsonPath("$[0].createdAt").value("2026-07-06T10:00:00Z"));
    }

    @Test
    void getMessages_passesTheBeforeCursor() throws Exception {
        when(chatMessageService.getMessages("john@example.com", 1L, 5L))
                .thenReturn(List.of(message(4L, "older")));

        mockMvc.perform(get("/api/projects/1/chat/messages?before=5").principal(PRINCIPAL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(4));
    }

    @Test
    void getMessages_returns403_whenUserIsNotAMember() throws Exception {
        when(chatMessageService.getMessages("john@example.com", 1L, null))
                .thenThrow(new ProjectAccessDeniedException("You do not have access to this project"));

        mockMvc.perform(get("/api/projects/1/chat/messages").principal(PRINCIPAL))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.project")
                        .value("You do not have access to this project"));
    }

    @Test
    void getMessages_returns404_whenProjectDoesNotExist() throws Exception {
        when(chatMessageService.getMessages("john@example.com", 99L, null))
                .thenThrow(new ProjectNotFoundException("Project not found"));

        mockMvc.perform(get("/api/projects/99/chat/messages").principal(PRINCIPAL))
                .andExpect(status().isNotFound());
    }
}
