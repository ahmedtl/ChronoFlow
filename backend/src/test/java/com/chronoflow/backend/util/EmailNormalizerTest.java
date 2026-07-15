package com.chronoflow.backend.util;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class EmailNormalizerTest {

    @Test
    void normalize_trimsWhitespaceAndLowercases() {
        assertThat(EmailNormalizer.normalize("  John.Doe@Example.COM  "))
                .isEqualTo("john.doe@example.com");
    }

    @Test
    void normalize_leavesAnAlreadyNormalizedEmailUnchanged() {
        assertThat(EmailNormalizer.normalize("john@example.com")).isEqualTo("john@example.com");
    }

    @Test
    void normalize_returnsNull_forNull() {
        assertThat(EmailNormalizer.normalize(null)).isNull();
    }
}
