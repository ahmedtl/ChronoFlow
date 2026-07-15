package com.chronoflow.backend.controller;

import com.chronoflow.backend.dto.ChangePasswordRequest;
import com.chronoflow.backend.dto.UpdateTimeZoneRequest;
import com.chronoflow.backend.dto.UserResponse;
import com.chronoflow.backend.exception.InvalidPasswordException;
import com.chronoflow.backend.exception.InvalidTimeZoneException;
import com.chronoflow.backend.repository.UserRepository;
import com.chronoflow.backend.service.JwtService;
import com.chronoflow.backend.service.UserService;
import tools.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(UserController.class)
@AutoConfigureMockMvc(addFilters = false)
class UserControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private UserService userService;

    @MockitoBean
    private JwtService jwtService;

    @MockitoBean
    private UserRepository userRepository;

    @Test
    void changePassword_returns204_whenCurrentPasswordIsCorrect() throws Exception {
        ChangePasswordRequest request = new ChangePasswordRequest("oldPassword123", "newPassword123");

        mockMvc.perform(put("/api/users/me/password")
                        .principal(new UsernamePasswordAuthenticationToken("john@example.com", null))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isNoContent());

        verify(userService).changePassword(eq("john@example.com"), any(ChangePasswordRequest.class));
    }

    @Test
    void changePassword_returns400WithFieldError_whenCurrentPasswordIsWrong() throws Exception {
        ChangePasswordRequest request = new ChangePasswordRequest("wrongPassword", "newPassword123");

        doThrow(new InvalidPasswordException("Current password is incorrect"))
                .when(userService).changePassword(eq("john@example.com"), any(ChangePasswordRequest.class));

        mockMvc.perform(put("/api/users/me/password")
                        .principal(new UsernamePasswordAuthenticationToken("john@example.com", null))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.currentPassword").value("Current password is incorrect"));
    }

    @Test
    void updateTimeZone_returns200WithUpdatedUser() throws Exception {
        when(userService.updateTimeZone(eq("john@example.com"), any(UpdateTimeZoneRequest.class)))
                .thenReturn(new UserResponse(1L, "John", "Doe", "john@example.com", "Europe/Berlin"));

        mockMvc.perform(put("/api/users/me/timezone")
                        .principal(new UsernamePasswordAuthenticationToken("john@example.com", null))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new UpdateTimeZoneRequest("Europe/Berlin"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.preferredTimeZone").value("Europe/Berlin"));
    }

    @Test
    void updateTimeZone_returns400_whenZoneIsUnknown() throws Exception {
        when(userService.updateTimeZone(eq("john@example.com"), any(UpdateTimeZoneRequest.class)))
                .thenThrow(new InvalidTimeZoneException("Unknown time zone"));

        mockMvc.perform(put("/api/users/me/timezone")
                        .principal(new UsernamePasswordAuthenticationToken("john@example.com", null))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new UpdateTimeZoneRequest("Mars/Olympus_Mons"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.preferredTimeZone").value("Unknown time zone"));
    }

    @Test
    void changePassword_returns400_whenNewPasswordIsTooShort() throws Exception {
        ChangePasswordRequest request = new ChangePasswordRequest("oldPassword123", "short");

        mockMvc.perform(put("/api/users/me/password")
                        .principal(new UsernamePasswordAuthenticationToken("john@example.com", null))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.newPassword").value("Password must be at least 8 characters"));
    }
}
