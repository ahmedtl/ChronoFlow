package com.chronoflow.backend.controller;

import com.chronoflow.backend.dto.LoginRequest;
import com.chronoflow.backend.dto.LoginResponse;
import com.chronoflow.backend.dto.UserResponse;
import com.chronoflow.backend.exception.InvalidCredentialsException;
import com.chronoflow.backend.repository.UserRepository;
import com.chronoflow.backend.service.AuthService;
import com.chronoflow.backend.service.JwtService;
import com.chronoflow.backend.service.UserService;
import tools.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(AuthController.class)
@AutoConfigureMockMvc(addFilters = false)
class AuthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private UserService userService;

    @MockitoBean
    private AuthService authService;

    @MockitoBean
    private JwtService jwtService;

    @MockitoBean
    private UserRepository userRepository;

    @Test
    void login_returns200WithTokenAndUser_whenCredentialsAreValid() throws Exception {
        LoginRequest request = new LoginRequest("john@example.com", "plainPassword123");
        UserResponse userResponse = new UserResponse(1L, "John", "Doe", "john@example.com", null);
        LoginResponse loginResponse = new LoginResponse("jwt-token", 86_400L, userResponse);

        when(authService.login(any(LoginRequest.class))).thenReturn(loginResponse);

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").value("jwt-token"))
                .andExpect(jsonPath("$.expiresIn").value(86400))
                .andExpect(jsonPath("$.user.email").value("john@example.com"))
                .andExpect(jsonPath("$.user.password").doesNotExist());
    }

    @Test
    void login_returns401_whenCredentialsAreInvalid() throws Exception {
        LoginRequest request = new LoginRequest("john@example.com", "wrongPassword");

        when(authService.login(any(LoginRequest.class)))
                .thenThrow(new InvalidCredentialsException("Invalid email or password"));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.form").value("Invalid email or password"));
    }

    @Test
    void login_returns400_whenRequestBodyFailsValidation() throws Exception {
        String invalidBody = "{\"email\":\"not-an-email\",\"password\":\"\"}";

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidBody))
                .andExpect(status().isBadRequest());
    }
}
