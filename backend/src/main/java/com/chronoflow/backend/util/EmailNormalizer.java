package com.chronoflow.backend.util;

import java.util.Locale;

/**
 * Normalizes email addresses so lookups and uniqueness checks are consistent
 * regardless of surrounding whitespace or capitalization.
 */
public final class EmailNormalizer {

    private EmailNormalizer() {
    }

    /** Trims surrounding whitespace and lowercases the email; null stays null. */
    public static String normalize(String email) {
        return email == null ? null : email.trim().toLowerCase(Locale.ROOT);
    }
}
