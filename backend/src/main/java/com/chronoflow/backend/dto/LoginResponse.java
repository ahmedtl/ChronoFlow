package com.chronoflow.backend.dto;

public record LoginResponse(
        String token,
        long expiresIn,
        UserResponse user
) {
}
