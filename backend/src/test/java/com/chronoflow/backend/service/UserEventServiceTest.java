package com.chronoflow.backend.service;

import com.chronoflow.backend.dto.UserEventResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.util.List;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

@ExtendWith(MockitoExtension.class)
class UserEventServiceTest {

    @Mock
    private SimpMessagingTemplate messagingTemplate;

    @InjectMocks
    private UserEventService userEventService;

    @Test
    void publish_sendsTheEventToEachUsersTopic() {
        userEventService.publish(List.of(7L, 9L), UserEventResponse.TASKS_CHANGED);

        UserEventResponse event = new UserEventResponse(UserEventResponse.TASKS_CHANGED);
        verify(messagingTemplate).convertAndSend("/topic/users/7/events", event);
        verify(messagingTemplate).convertAndSend("/topic/users/9/events", event);
    }

    @Test
    void publish_sendsToASingleUsersTopic() {
        userEventService.publish(7L, UserEventResponse.PROJECT_SHARED);

        verify(messagingTemplate).convertAndSend(
                "/topic/users/7/events", new UserEventResponse(UserEventResponse.PROJECT_SHARED));
    }

    @Test
    void publish_sendsNothingForNoRecipients() {
        userEventService.publish(List.of(), UserEventResponse.PROJECT_DELETED);

        verifyNoInteractions(messagingTemplate);
    }
}
