package com.chronoflow.backend.service;

import com.chronoflow.backend.model.User;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class JwtServiceTest {

    private static final String SECRET = "0123456789abcdef0123456789abcdef0123456789abcdef";

    private final JwtService jwtService = new JwtService(SECRET, 60_000);

    private User user(String email) {
        User user = new User();
        user.setId(1L);
        user.setFirstName("John");
        user.setLastName("Doe");
        user.setEmail(email);
        user.setPassword("hashedPassword");
        return user;
    }

    @Test
    void extractEmail_returnsTheUserEmailForAValidToken() {
        String token = jwtService.generateToken(user("john@example.com"));

        assertThat(jwtService.extractEmail(token)).contains("john@example.com");
    }

    @Test
    void extractEmail_returnsEmptyForMalformedToken() {
        assertThat(jwtService.extractEmail("not-a-real-token")).isEmpty();
    }

    @Test
    void extractEmail_returnsEmptyForTokenSignedWithADifferentSecret() {
        JwtService otherJwtService = new JwtService(
                "fedcba9876543210fedcba9876543210fedcba9876543210",
                60_000
        );
        String token = otherJwtService.generateToken(user("john@example.com"));

        assertThat(jwtService.extractEmail(token)).isEmpty();
    }

    @Test
    void extractEmail_returnsEmptyForExpiredToken() {
        JwtService expiringJwtService = new JwtService(SECRET, -1_000);
        String token = expiringJwtService.generateToken(user("john@example.com"));

        assertThat(expiringJwtService.extractEmail(token)).isEmpty();
    }

    @Test
    void getExpirationSeconds_returnsTheConfiguredExpirationInSeconds() {
        assertThat(jwtService.getExpirationSeconds()).isEqualTo(60);
    }
}
