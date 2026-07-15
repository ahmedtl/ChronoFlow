package com.chronoflow.backend.service;

import com.chronoflow.backend.dto.UserEventResponse;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.util.Collection;
import java.util.List;

/** Publishes real-time events to users' personal WebSocket topics. */
@Service
public class UserEventService {

    private final SimpMessagingTemplate messagingTemplate;

    public UserEventService(SimpMessagingTemplate messagingTemplate) {
        this.messagingTemplate = messagingTemplate;
    }

    public void publish(Long userId, String type) {
        publish(List.of(userId), type);
    }

    public void publish(Collection<Long> userIds, String type) {
        UserEventResponse event = new UserEventResponse(type);
        for (Long userId : userIds) {
            messagingTemplate.convertAndSend("/topic/users/" + userId + "/events", event);
        }
    }
}
