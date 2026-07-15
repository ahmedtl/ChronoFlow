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
import com.chronoflow.backend.util.EmailNormalizer;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.DateTimeException;
import java.time.ZoneId;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public UserResponse register(RegisterRequest request) {
        String email = EmailNormalizer.normalize(request.email());
        if (userRepository.existsByEmail(email)) {
            throw new EmailAlreadyExistsException("Email is already registered");
        }

        User user = new User();
        user.setFirstName(request.firstName());
        user.setLastName(request.lastName());
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(request.password()));

        User saved = userRepository.save(user);

        return toResponse(saved);
    }

    public void changePassword(String email, ChangePasswordRequest request) {
        User user = userRepository.findByEmail(email).orElseThrow();

        if (!passwordEncoder.matches(request.currentPassword(), user.getPassword())) {
            throw new InvalidPasswordException("Current password is incorrect");
        }

        user.setPassword(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
    }

    public UserResponse updateTimeZone(String email, UpdateTimeZoneRequest request) {
        try {
            ZoneId.of(request.preferredTimeZone());
        } catch (DateTimeException ex) {
            throw new InvalidTimeZoneException("Unknown time zone");
        }

        User user = userRepository.findByEmail(email).orElseThrow();
        user.setPreferredTimeZone(request.preferredTimeZone());
        return toResponse(userRepository.save(user));
    }

    private UserResponse toResponse(User user) {
        return new UserResponse(
                user.getId(),
                user.getFirstName(),
                user.getLastName(),
                user.getEmail(),
                user.getPreferredTimeZone()
        );
    }
}
