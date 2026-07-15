package com.chronoflow.backend.configuration;

import com.chronoflow.backend.model.User;
import com.chronoflow.backend.repository.UserRepository;
import com.chronoflow.backend.service.JwtService;
import com.chronoflow.backend.service.ProjectAccessService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WebSocketAuthenticationInterceptorTest {

    private static final String EMAIL = "john@example.com";
    private static final Long USER_ID = 7L;

    @Mock
    private JwtService jwtService;

    @Mock
    private UserRepository userRepository;

    @Mock
    private ProjectAccessService projectAccessService;

    @InjectMocks
    private WebSocketAuthenticationInterceptor interceptor;

    private final MessageChannel channel = mock(MessageChannel.class);

    private Message<byte[]> connectMessage(String authorizationHeader) {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);
        if (authorizationHeader != null) {
            accessor.addNativeHeader("Authorization", authorizationHeader);
        }
        accessor.setLeaveMutable(true);
        return MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
    }

    private Message<byte[]> subscribeMessage(String destination, boolean authenticated) {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        accessor.setDestination(destination);
        if (authenticated) {
            accessor.setUser(new UsernamePasswordAuthenticationToken(EMAIL, null, List.of()));
        }
        accessor.setLeaveMutable(true);
        return MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
    }

    private User user() {
        User user = new User();
        user.setId(USER_ID);
        user.setEmail(EMAIL);
        return user;
    }

    @Test
    void connect_withValidToken_authenticatesTheSession() {
        when(jwtService.extractEmail("valid-token")).thenReturn(Optional.of(EMAIL));
        when(userRepository.existsByEmail(EMAIL)).thenReturn(true);

        Message<?> result = interceptor.preSend(connectMessage("Bearer valid-token"), channel);

        StompHeaderAccessor accessor =
                MessageHeaderAccessor.getAccessor(result, StompHeaderAccessor.class);
        assertThat(accessor.getUser()).isNotNull();
        assertThat(accessor.getUser().getName()).isEqualTo(EMAIL);
    }

    @Test
    void connect_withoutToken_isDenied() {
        assertThatThrownBy(() -> interceptor.preSend(connectMessage(null), channel))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void connect_withInvalidToken_isDenied() {
        when(jwtService.extractEmail("bad-token")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> interceptor.preSend(connectMessage("Bearer bad-token"), channel))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void subscribe_toAProjectChatTheUserIsMemberOf_isAllowed() {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user()));
        when(projectAccessService.isMember(1L, USER_ID)).thenReturn(true);

        Message<byte[]> message = subscribeMessage("/topic/projects/1/chat", true);

        assertThat(interceptor.preSend(message, channel)).isSameAs(message);
    }

    @Test
    void subscribe_whenUserIsNotAMember_isDenied() {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user()));
        when(projectAccessService.isMember(1L, USER_ID)).thenReturn(false);

        assertThatThrownBy(() ->
                interceptor.preSend(subscribeMessage("/topic/projects/1/chat", true), channel))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void subscribe_withoutAuthentication_isDenied() {
        assertThatThrownBy(() ->
                interceptor.preSend(subscribeMessage("/topic/projects/1/chat", false), channel))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void subscribe_toTheUsersOwnNotificationsTopic_isAllowed() {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user()));

        Message<byte[]> message =
                subscribeMessage("/topic/users/" + USER_ID + "/notifications", true);

        assertThat(interceptor.preSend(message, channel)).isSameAs(message);
    }

    @Test
    void subscribe_toAnotherUsersNotificationsTopic_isDenied() {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user()));

        assertThatThrownBy(() ->
                interceptor.preSend(subscribeMessage("/topic/users/99/notifications", true), channel))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void subscribe_toTheUsersOwnEventsTopic_isAllowed() {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user()));

        Message<byte[]> message =
                subscribeMessage("/topic/users/" + USER_ID + "/events", true);

        assertThat(interceptor.preSend(message, channel)).isSameAs(message);
    }

    @Test
    void subscribe_toAnotherUsersEventsTopic_isDenied() {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user()));

        assertThatThrownBy(() ->
                interceptor.preSend(subscribeMessage("/topic/users/99/events", true), channel))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void subscribe_toAnyOtherDestination_isDenied() {
        assertThatThrownBy(() ->
                interceptor.preSend(subscribeMessage("/topic/other", true), channel))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void otherFrames_passThroughUnchanged() {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SEND);
        accessor.setDestination("/app/projects/1/chat");
        accessor.setLeaveMutable(true);
        Message<byte[]> message =
                MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        assertThat(interceptor.preSend(message, channel)).isSameAs(message);
    }
}
