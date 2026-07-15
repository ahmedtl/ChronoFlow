package com.chronoflow.backend.service;

import com.chronoflow.backend.dto.ChangePasswordRequest;
import com.chronoflow.backend.dto.RegisterRequest;
import com.chronoflow.backend.dto.UpdateTimeZoneRequest;
import com.chronoflow.backend.dto.UserResponse;
import com.chronoflow.backend.exception.EmailAlreadyExistsException;
import com.chronoflow.backend.exception.InvalidPasswordException;
import com.chronoflow.backend.exception.InvalidTimeZoneException;
import com.chronoflow.backend.model.User;
import com.chronoflow.backend.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @InjectMocks
    private UserService userService;

    @Test
    void register_savesUserWithHashedPassword_whenEmailIsNotTaken() {
        RegisterRequest request = new RegisterRequest("John", "Doe", "john@example.com", "plainPassword123");

        when(userRepository.existsByEmail(request.email())).thenReturn(false);
        when(passwordEncoder.encode(request.password())).thenReturn("hashedPassword");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
            User user = invocation.getArgument(0);
            user.setId(1L);
            return user;
        });

        UserResponse response = userService.register(request);

        assertThat(response.id()).isEqualTo(1L);
        assertThat(response.firstName()).isEqualTo("John");
        assertThat(response.lastName()).isEqualTo("Doe");
        assertThat(response.email()).isEqualTo("john@example.com");

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        assertThat(userCaptor.getValue().getPassword()).isEqualTo("hashedPassword");
    }

    @Test
    void register_throwsEmailAlreadyExistsException_whenEmailIsTaken() {
        RegisterRequest request = new RegisterRequest("John", "Doe", "john@example.com", "plainPassword123");

        when(userRepository.existsByEmail(request.email())).thenReturn(true);

        assertThatThrownBy(() -> userService.register(request))
                .isInstanceOf(EmailAlreadyExistsException.class);

        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void register_normalizesEmailByTrimmingAndLowercasing() {
        RegisterRequest request = new RegisterRequest("John", "Doe", "  John@Example.COM  ", "plainPassword123");

        when(userRepository.existsByEmail("john@example.com")).thenReturn(false);
        when(passwordEncoder.encode(request.password())).thenReturn("hashedPassword");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
            User user = invocation.getArgument(0);
            user.setId(1L);
            return user;
        });

        UserResponse response = userService.register(request);

        assertThat(response.email()).isEqualTo("john@example.com");

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        assertThat(userCaptor.getValue().getEmail()).isEqualTo("john@example.com");
    }

    @Test
    void register_rejectsDuplicateThatDiffersOnlyByCapitalization() {
        RegisterRequest request = new RegisterRequest("John", "Doe", "JOHN@EXAMPLE.COM", "plainPassword123");

        // an account already exists under the normalized address
        when(userRepository.existsByEmail("john@example.com")).thenReturn(true);

        assertThatThrownBy(() -> userService.register(request))
                .isInstanceOf(EmailAlreadyExistsException.class);

        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void changePassword_savesNewHashedPassword_whenCurrentPasswordIsCorrect() {
        User user = new User();
        user.setEmail("john@example.com");
        user.setPassword("hashedOldPassword");

        when(userRepository.findByEmail("john@example.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("oldPassword123", "hashedOldPassword")).thenReturn(true);
        when(passwordEncoder.encode("newPassword123")).thenReturn("hashedNewPassword");

        userService.changePassword("john@example.com", new ChangePasswordRequest("oldPassword123", "newPassword123"));

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        assertThat(userCaptor.getValue().getPassword()).isEqualTo("hashedNewPassword");
    }

    @Test
    void updateTimeZone_savesTheZoneAndReturnsIt() {
        User user = new User();
        user.setId(1L);
        user.setEmail("john@example.com");
        user.setFirstName("John");
        user.setLastName("Doe");

        when(userRepository.findByEmail("john@example.com")).thenReturn(Optional.of(user));
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        UserResponse response = userService.updateTimeZone(
                "john@example.com", new UpdateTimeZoneRequest("Europe/Berlin"));

        assertThat(response.preferredTimeZone()).isEqualTo("Europe/Berlin");

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        assertThat(userCaptor.getValue().getPreferredTimeZone()).isEqualTo("Europe/Berlin");
    }

    @Test
    void updateTimeZone_throws_whenZoneIsNotAValidIanaIdentifier() {
        assertThatThrownBy(() -> userService.updateTimeZone("john@example.com",
                new UpdateTimeZoneRequest("Mars/Olympus_Mons")))
                .isInstanceOf(InvalidTimeZoneException.class);

        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void changePassword_throwsInvalidPasswordException_whenCurrentPasswordIsWrong() {
        User user = new User();
        user.setEmail("john@example.com");
        user.setPassword("hashedOldPassword");

        when(userRepository.findByEmail("john@example.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("wrongPassword", "hashedOldPassword")).thenReturn(false);

        assertThatThrownBy(() -> userService.changePassword("john@example.com",
                new ChangePasswordRequest("wrongPassword", "newPassword123")))
                .isInstanceOf(InvalidPasswordException.class);

        verify(userRepository, never()).save(any(User.class));
    }
}
