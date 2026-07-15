package com.chronoflow.backend.dto;

public record UserResponse(
        Long id,
        String firstName,
        String lastName,
        String email,
        String preferredTimeZone
) {
}
