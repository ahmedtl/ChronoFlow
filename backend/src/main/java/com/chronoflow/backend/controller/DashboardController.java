package com.chronoflow.backend.controller;

import com.chronoflow.backend.dto.DailyActivityResponse;
import com.chronoflow.backend.service.DashboardService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping("/activity")
    public ResponseEntity<List<DailyActivityResponse>> getActivity(
            Principal principal,
            @RequestParam(required = false) String timeZone
    ) {
        return ResponseEntity.ok(dashboardService.getDailyActivity(principal.getName(), timeZone));
    }
}
