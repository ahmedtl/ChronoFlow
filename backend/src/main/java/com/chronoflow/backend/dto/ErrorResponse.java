package com.chronoflow.backend.dto;

import java.util.Map;

public record ErrorResponse(
        Map<String, String> errors
) {
}
