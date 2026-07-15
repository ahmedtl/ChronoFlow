package com.chronoflow.backend.service;

import com.chronoflow.backend.dto.ChatMessageRequest;
import com.chronoflow.backend.dto.ChatMessageResponse;
import com.chronoflow.backend.exception.InvalidChatMessageException;
import com.chronoflow.backend.exception.ProjectAccessDeniedException;
import com.chronoflow.backend.model.ChatMessage;
import com.chronoflow.backend.model.Project;
import com.chronoflow.backend.model.User;
import com.chronoflow.backend.repository.ChatMessageRepository;
import com.chronoflow.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Pageable;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ChatMessageServiceTest {

    private static final String EMAIL = "john@example.com";
    private static final Long PROJECT_ID = 1L;
    private static final Long USER_ID = 7L;

    @Mock
    private ChatMessageRepository chatMessageRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private ProjectAccessService projectAccessService;

    @InjectMocks
    private ChatMessageService chatMessageService;

    private User user;
    private Project project;

    @BeforeEach
    void createUserAndProject() {
        user = new User();
        user.setId(USER_ID);
        user.setEmail(EMAIL);
        user.setFirstName("John");
        user.setLastName("Doe");
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));

        project = new Project();
        project.setId(PROJECT_ID);
        project.setName("University");
    }

    private ChatMessage message(Long id, String text) {
        ChatMessage chatMessage = new ChatMessage();
        chatMessage.setId(id);
        chatMessage.setMessage(text);
        chatMessage.setProject(project);
        chatMessage.setSender(user);
        chatMessage.setCreatedAt(Instant.parse("2026-07-06T10:00:00Z"));
        return chatMessage;
    }

    @Test
    void send_savesAndReturnsTheMessage() {
        when(projectAccessService.requireMember(PROJECT_ID, USER_ID)).thenReturn(project);
        when(chatMessageRepository.save(any(ChatMessage.class))).thenAnswer(invocation -> {
            ChatMessage saved = invocation.getArgument(0);
            saved.setId(42L);
            return saved;
        });

        ChatMessageResponse response =
                chatMessageService.send(EMAIL, PROJECT_ID, new ChatMessageRequest("  Hello team  "));

        assertThat(response.id()).isEqualTo(42L);
        assertThat(response.message()).isEqualTo("Hello team");
        assertThat(response.projectId()).isEqualTo(PROJECT_ID);
        assertThat(response.senderId()).isEqualTo(USER_ID);
        assertThat(response.senderFirstName()).isEqualTo("John");
        assertThat(response.senderLastName()).isEqualTo("Doe");
        assertThat(response.createdAt()).isNotNull();
    }

    @Test
    void send_throws403_whenUserIsNotAMember() {
        doThrow(new ProjectAccessDeniedException("You do not have access to this project"))
                .when(projectAccessService).requireMember(PROJECT_ID, USER_ID);

        assertThatThrownBy(() ->
                chatMessageService.send(EMAIL, PROJECT_ID, new ChatMessageRequest("Hello")))
                .isInstanceOf(ProjectAccessDeniedException.class);
        verify(chatMessageRepository, never()).save(any());
    }

    @Test
    void send_throws_whenMessageIsBlank() {
        assertThatThrownBy(() ->
                chatMessageService.send(EMAIL, PROJECT_ID, new ChatMessageRequest("   ")))
                .isInstanceOf(InvalidChatMessageException.class);
        verify(chatMessageRepository, never()).save(any());
    }

    @Test
    void send_throws_whenMessageIsTooLong() {
        String tooLong = "a".repeat(ChatMessageService.MAX_MESSAGE_LENGTH + 1);

        assertThatThrownBy(() ->
                chatMessageService.send(EMAIL, PROJECT_ID, new ChatMessageRequest(tooLong)))
                .isInstanceOf(InvalidChatMessageException.class);
        verify(chatMessageRepository, never()).save(any());
    }

    @Test
    void getMessages_returnsLatestPageInChronologicalOrder() {
        when(chatMessageRepository.findByProjectIdOrderByIdDesc(eq(PROJECT_ID), any(Pageable.class)))
                .thenReturn(List.of(message(3L, "third"), message(2L, "second"), message(1L, "first")));

        List<ChatMessageResponse> messages = chatMessageService.getMessages(EMAIL, PROJECT_ID, null);

        assertThat(messages).extracting(ChatMessageResponse::id).containsExactly(1L, 2L, 3L);
        assertThat(messages).extracting(ChatMessageResponse::message)
                .containsExactly("first", "second", "third");
    }

    @Test
    void getMessages_usesTheCursor_whenBeforeIsGiven() {
        when(chatMessageRepository.findByProjectIdAndIdLessThanOrderByIdDesc(
                eq(PROJECT_ID), eq(5L), any(Pageable.class)))
                .thenReturn(List.of(message(4L, "older")));

        List<ChatMessageResponse> messages = chatMessageService.getMessages(EMAIL, PROJECT_ID, 5L);

        assertThat(messages).extracting(ChatMessageResponse::id).containsExactly(4L);
        verify(chatMessageRepository)
                .findByProjectIdAndIdLessThanOrderByIdDesc(eq(PROJECT_ID), eq(5L), any(Pageable.class));
    }

    @Test
    void getMessages_throws403_whenUserIsNotAMember() {
        doThrow(new ProjectAccessDeniedException("You do not have access to this project"))
                .when(projectAccessService).requireMember(PROJECT_ID, USER_ID);

        assertThatThrownBy(() -> chatMessageService.getMessages(EMAIL, PROJECT_ID, null))
                .isInstanceOf(ProjectAccessDeniedException.class);
    }
}
