package com.chronoflow.backend.configuration;

import com.chronoflow.backend.repository.UserRepository;
import com.chronoflow.backend.service.JwtService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class JwtAuthenticationFilterTest {

    @Mock
    private JwtService jwtService;

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private JwtAuthenticationFilter filter;

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    private MockHttpServletRequest requestWithToken(String token) {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer " + token);
        return request;
    }

    @Test
    void authenticates_whenTokenIsValidAndUserExists() throws Exception {
        when(jwtService.extractEmail("jwt-token")).thenReturn(Optional.of("john@example.com"));
        when(userRepository.existsByEmail("john@example.com")).thenReturn(true);

        filter.doFilter(requestWithToken("jwt-token"), new MockHttpServletResponse(), new MockFilterChain());

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNotNull();
        assertThat(SecurityContextHolder.getContext().getAuthentication().getPrincipal())
                .isEqualTo("john@example.com");
    }

    @Test
    void doesNotAuthenticate_whenUserNoLongerExists() throws Exception {
        when(jwtService.extractEmail("jwt-token")).thenReturn(Optional.of("deleted@example.com"));
        when(userRepository.existsByEmail("deleted@example.com")).thenReturn(false);

        filter.doFilter(requestWithToken("jwt-token"), new MockHttpServletResponse(), new MockFilterChain());

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    @Test
    void doesNotAuthenticate_whenTokenIsInvalid() throws Exception {
        when(jwtService.extractEmail("bad-token")).thenReturn(Optional.empty());

        filter.doFilter(requestWithToken("bad-token"), new MockHttpServletResponse(), new MockFilterChain());

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    @Test
    void doesNotAuthenticate_whenAuthorizationHeaderIsMissing() throws Exception {
        filter.doFilter(new MockHttpServletRequest(), new MockHttpServletResponse(), new MockFilterChain());

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }
}
