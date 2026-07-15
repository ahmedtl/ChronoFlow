package com.chronoflow.backend.dto;

import com.chronoflow.backend.model.ProjectRole;

public record ProjectMemberResponse(
        Long userId,
        String firstName,
        String lastName,
        String email,
        ProjectRole role
) {
}
