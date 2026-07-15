package com.chronoflow.backend.controller;

import com.chronoflow.backend.dto.ChangePasswordRequest;
import com.chronoflow.backend.dto.UpdateTimeZoneRequest;
import com.chronoflow.backend.dto.UserResponse;
import com.chronoflow.backend.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.security.Principal;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @PutMapping("/me/password")
    public ResponseEntity<Void> changePassword(
            Principal principal,
            @Valid @RequestBody ChangePasswordRequest request
    ) {
        userService.changePassword(principal.getName(), request);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/me/timezone")
    public ResponseEntity<UserResponse> updateTimeZone(
            Principal principal,
            @Valid @RequestBody UpdateTimeZoneRequest request
    ) {
        return ResponseEntity.ok(userService.updateTimeZone(principal.getName(), request));
    }
}
