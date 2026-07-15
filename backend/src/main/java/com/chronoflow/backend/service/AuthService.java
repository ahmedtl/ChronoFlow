package com.chronoflow.backend.service;

import com.chronoflow.backend.dto.LoginRequest;
import com.chronoflow.backend.dto.LoginResponse;
import com.chronoflow.backend.dto.UserResponse;
import com.chronoflow.backend.exception.InvalidCredentialsException;
import com.chronoflow.backend.model.User;
import com.chronoflow.backend.repository.UserRepository;
import com.chronoflow.backend.util.EmailNormalizer;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    public LoginResponse login(LoginRequest request) {
        User user = userRepository.findByEmail(EmailNormalizer.normalize(request.email()))
                .orElseThrow(() -> new InvalidCredentialsException("Invalid email or password"));

        if (!passwordEncoder.matches(request.password(), user.getPassword())) {
            throw new InvalidCredentialsException("Invalid email or password");
        }

        String token = jwtService.generateToken(user);
        UserResponse userResponse = new UserResponse(
                user.getId(),
                user.getFirstName(),
                user.getLastName(),
                user.getEmail(),
                user.getPreferredTimeZone()
        );

        return new LoginResponse(token, jwtService.getExpirationSeconds(), userResponse);
    }
}
