package com.chronoflow.backend.dto;

import jakarta.validation.constraints.NotBlank;

public record ProjectRequest(
        @NotBlank(message = "Project name is required")
        String name,

        Long parentProjectId
) {
}
