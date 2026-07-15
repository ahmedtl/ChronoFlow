package com.chronoflow.backend.controller;

import com.chronoflow.backend.dto.DailyActivityResponse;
import com.chronoflow.backend.exception.InvalidTimeZoneException;
import com.chronoflow.backend.repository.UserRepository;
import com.chronoflow.backend.service.DashboardService;
import com.chronoflow.backend.service.JwtService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.security.Principal;
import java.time.LocalDate;
import java.util.List;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(DashboardController.class)
@AutoConfigureMockMvc(addFilters = false)
class DashboardControllerTest {

    private static final Principal PRINCIPAL =
            new UsernamePasswordAuthenticationToken("john@example.com", null);

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private DashboardService dashboardService;

    @MockitoBean
    private JwtService jwtService;

    @MockitoBean
    private UserRepository userRepository;

    @Test
    void getActivity_returns200WithDailyAggregates() throws Exception {
        when(dashboardService.getDailyActivity("john@example.com", "Europe/Berlin"))
                .thenReturn(List.of(
                        new DailyActivityResponse(LocalDate.parse("2026-07-06"), 20_520_000L, 3)
                ));

        mockMvc.perform(get("/api/dashboard/activity?timeZone=Europe/Berlin").principal(PRINCIPAL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].date").value("2026-07-06"))
                .andExpect(jsonPath("$[0].totalTimeMs").value(20520000))
                .andExpect(jsonPath("$[0].taskCount").value(3));
    }

    @Test
    void getActivity_worksWithoutATimeZoneParameter() throws Exception {
        when(dashboardService.getDailyActivity("john@example.com", null))
                .thenReturn(List.of());

        mockMvc.perform(get("/api/dashboard/activity").principal(PRINCIPAL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void getActivity_returns400_forAnUnknownTimeZone() throws Exception {
        when(dashboardService.getDailyActivity("john@example.com", "Mars/Olympus"))
                .thenThrow(new InvalidTimeZoneException("Unknown time zone"));

        mockMvc.perform(get("/api/dashboard/activity?timeZone=Mars/Olympus").principal(PRINCIPAL))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.preferredTimeZone").value("Unknown time zone"));
    }
}
