package com.chronoflow.backend.service;

import com.chronoflow.backend.dto.NotificationResponse;
import com.chronoflow.backend.exception.NotificationNotFoundException;
import com.chronoflow.backend.model.Notification;
import com.chronoflow.backend.model.Project;
import com.chronoflow.backend.model.User;
import com.chronoflow.backend.repository.NotificationRepository;
import com.chronoflow.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class NotificationServiceTest {

    private static final String EMAIL = "john@example.com";
    private static final Long USER_ID = 7L;

    @Mock
    private NotificationRepository notificationRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private SimpMessagingTemplate messagingTemplate;

    @InjectMocks
    private NotificationService notificationService;

    private User user;
    private Project project;

    @BeforeEach
    void createUserAndProject() {
        user = new User();
        user.setId(USER_ID);
        user.setEmail(EMAIL);

        project = new Project();
        project.setId(1L);
        project.setName("University");
    }

    private Notification notification(Long id, boolean read) {
        Notification notification = new Notification();
        notification.setId(id);
        notification.setUser(user);
        notification.setProject(project);
        notification.setMessage("You have been added to the project \"University\"");
        notification.setRead(read);
        notification.setCreatedAt(Instant.parse("2026-07-06T10:00:00Z"));
        return notification;
    }

    @Test
    void getNotifications_returnsTheLatestTenOfTheUser() {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        when(notificationRepository.findTop10ByUserIdOrderByCreatedAtDesc(USER_ID))
                .thenReturn(List.of(notification(2L, false), notification(1L, true)));

        List<NotificationResponse> responses = notificationService.getNotifications(EMAIL);

        assertThat(responses).containsExactly(
                new NotificationResponse(2L, 1L,
                        "You have been added to the project \"University\"",
                        false, Instant.parse("2026-07-06T10:00:00Z")),
                new NotificationResponse(1L, 1L,
                        "You have been added to the project \"University\"",
                        true, Instant.parse("2026-07-06T10:00:00Z"))
        );
    }

    @Test
    void markAsRead_marksAndSavesTheNotification() {
        Notification notification = notification(5L, false);
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        when(notificationRepository.findByIdAndUserId(5L, USER_ID))
                .thenReturn(Optional.of(notification));
        when(notificationRepository.save(notification)).thenReturn(notification);

        NotificationResponse response = notificationService.markAsRead(EMAIL, 5L);

        assertThat(notification.isRead()).isTrue();
        assertThat(response.isRead()).isTrue();
        verify(notificationRepository).save(notification);
    }

    @Test
    void markAsRead_throws_whenNotificationDoesNotBelongToTheUser() {
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        when(notificationRepository.findByIdAndUserId(5L, USER_ID))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> notificationService.markAsRead(EMAIL, 5L))
                .isInstanceOf(NotificationNotFoundException.class);
        verify(notificationRepository, never()).save(any());
    }

    @Test
    void notifyAddedToProject_persistsTheNotification() {
        when(notificationRepository.save(any(Notification.class)))
                .thenAnswer(invocation -> {
                    Notification saved = invocation.getArgument(0);
                    saved.setId(42L);
                    return saved;
                });

        notificationService.notifyAddedToProject(user, project);

        ArgumentCaptor<Notification> captor = ArgumentCaptor.forClass(Notification.class);
        verify(notificationRepository).save(captor.capture());
        Notification saved = captor.getValue();
        assertThat(saved.getUser()).isEqualTo(user);
        assertThat(saved.getProject()).isEqualTo(project);
        assertThat(saved.getMessage())
                .isEqualTo("You have been added to the project \"University\"");
        assertThat(saved.isRead()).isFalse();
        assertThat(saved.getCreatedAt()).isNotNull();
    }

    @Test
    void notifyAddedToProject_pushesTheNotificationToTheRecipientsTopic() {
        when(notificationRepository.save(any(Notification.class)))
                .thenAnswer(invocation -> {
                    Notification saved = invocation.getArgument(0);
                    saved.setId(42L);
                    return saved;
                });

        notificationService.notifyAddedToProject(user, project);

        ArgumentCaptor<NotificationResponse> captor =
                ArgumentCaptor.forClass(NotificationResponse.class);
        verify(messagingTemplate).convertAndSend(
                eq("/topic/users/" + USER_ID + "/notifications"), captor.capture());
        NotificationResponse pushed = captor.getValue();
        assertThat(pushed.id()).isEqualTo(42L);
        assertThat(pushed.projectId()).isEqualTo(1L);
        assertThat(pushed.isRead()).isFalse();
    }
}
