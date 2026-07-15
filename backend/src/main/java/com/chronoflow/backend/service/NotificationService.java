package com.chronoflow.backend.service;

import com.chronoflow.backend.dto.NotificationResponse;
import com.chronoflow.backend.exception.NotificationNotFoundException;
import com.chronoflow.backend.model.Notification;
import com.chronoflow.backend.model.Project;
import com.chronoflow.backend.model.User;
import com.chronoflow.backend.repository.NotificationRepository;
import com.chronoflow.backend.repository.UserRepository;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final SimpMessagingTemplate messagingTemplate;

    public NotificationService(
            NotificationRepository notificationRepository,
            UserRepository userRepository,
            SimpMessagingTemplate messagingTemplate
    ) {
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
        this.messagingTemplate = messagingTemplate;
    }

    /** The user's latest 10 notifications, newest first. */
    public List<NotificationResponse> getNotifications(String email) {
        Long userId = getUser(email).getId();
        return notificationRepository.findTop10ByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(this::toResponse)
                .toList();
    }

    public NotificationResponse markAsRead(String email, Long id) {
        Notification notification = notificationRepository
                .findByIdAndUserId(id, getUser(email).getId())
                .orElseThrow(() -> new NotificationNotFoundException("Notification not found"));
        notification.setRead(true);
        return toResponse(notificationRepository.save(notification));
    }

    /**
     * Persists a notification telling the user they were added to a project
     * and pushes it to their personal WebSocket topic.
     */
    public void notifyAddedToProject(User recipient, Project project) {
        Notification notification = new Notification();
        notification.setUser(recipient);
        notification.setProject(project);
        notification.setMessage("You have been added to the project \"" + project.getName() + "\"");
        notification.setCreatedAt(Instant.now());

        NotificationResponse response = toResponse(notificationRepository.save(notification));
        messagingTemplate.convertAndSend(
                "/topic/users/" + recipient.getId() + "/notifications", response);
    }

    private User getUser(String email) {
        return userRepository.findByEmail(email).orElseThrow();
    }

    private NotificationResponse toResponse(Notification notification) {
        return new NotificationResponse(
                notification.getId(),
                notification.getProject() == null ? null : notification.getProject().getId(),
                notification.getMessage(),
                notification.isRead(),
                notification.getCreatedAt()
        );
    }
}
