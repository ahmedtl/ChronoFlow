package com.chronoflow.backend.configuration;

import com.chronoflow.backend.model.User;
import com.chronoflow.backend.repository.UserRepository;
import com.chronoflow.backend.service.JwtService;
import com.chronoflow.backend.service.ProjectAccessService;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Component;

import java.security.Principal;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * STOMP-level security. The WebSocket handshake itself is open (a browser
 * cannot send an Authorization header there), so the CONNECT frame must
 * carry the JWT instead. Subscriptions are restricted to the chat topic of
 * projects the authenticated user is a member of and to the user's own
 * notifications and events topics.
 */
@Component
public class WebSocketAuthenticationInterceptor implements ChannelInterceptor {

    private static final String BEARER_PREFIX = "Bearer ";
    private static final Pattern CHAT_TOPIC = Pattern.compile("/topic/projects/(\\d+)/chat");
    private static final Pattern USER_TOPIC = Pattern.compile("/topic/users/(\\d+)/(?:notifications|events)");

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final ProjectAccessService projectAccessService;

    public WebSocketAuthenticationInterceptor(
            JwtService jwtService,
            UserRepository userRepository,
            ProjectAccessService projectAccessService
    ) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.projectAccessService = projectAccessService;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null) {
            return message;
        }
        if (StompCommand.CONNECT.equals(accessor.getCommand())) {
            authenticate(accessor);
        } else if (StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {
            authorizeSubscription(accessor);
        }
        return message;
    }

    private void authenticate(StompHeaderAccessor accessor) {
        String header = accessor.getFirstNativeHeader("Authorization");
        if (header == null || !header.startsWith(BEARER_PREFIX)) {
            throw new AccessDeniedException("Missing authentication token");
        }
        String email = jwtService.extractEmail(header.substring(BEARER_PREFIX.length()))
                .filter(userRepository::existsByEmail)
                .orElseThrow(() -> new AccessDeniedException("Invalid authentication token"));
        accessor.setUser(new UsernamePasswordAuthenticationToken(email, null, List.of()));
    }

    private void authorizeSubscription(StompHeaderAccessor accessor) {
        Principal user = accessor.getUser();
        if (user == null) {
            throw new AccessDeniedException("Not authenticated");
        }
        String destination = accessor.getDestination();
        Matcher chatMatcher = destination == null ? null : CHAT_TOPIC.matcher(destination);
        Matcher userTopicMatcher = destination == null ? null : USER_TOPIC.matcher(destination);
        boolean isChatTopic = chatMatcher != null && chatMatcher.matches();
        boolean isUserTopic = userTopicMatcher != null && userTopicMatcher.matches();
        if (!isChatTopic && !isUserTopic) {
            throw new AccessDeniedException("Subscriptions to this destination are not allowed");
        }
        Long userId = userRepository.findByEmail(user.getName())
                .map(User::getId)
                .orElseThrow(() -> new AccessDeniedException("Not authenticated"));
        if (isChatTopic) {
            Long projectId = Long.valueOf(chatMatcher.group(1));
            if (!projectAccessService.isMember(projectId, userId)) {
                throw new AccessDeniedException("You do not have access to this project");
            }
        } else if (!userId.equals(Long.valueOf(userTopicMatcher.group(1)))) {
            throw new AccessDeniedException("You can only subscribe to your own topics");
        }
    }
}
