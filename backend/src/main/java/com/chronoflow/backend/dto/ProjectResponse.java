package com.chronoflow.backend.dto;

import java.util.List;

public record ProjectResponse(
        Long id,
        String name,
        Long parentProjectId,
        List<ProjectMemberResponse> members
) {
}
