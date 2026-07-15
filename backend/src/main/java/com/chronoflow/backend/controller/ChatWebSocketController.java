package com.chronoflow.backend.controller;

import com.chronoflow.backend.dto.ChatMessageRequest;
import com.chronoflow.backend.dto.ChatMessageResponse;
import com.chronoflow.backend.service.ChatMessageService;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.security.Principal;

@Controller
public class ChatWebSocketController {

    private final ChatMessageService chatMessageService;
    private final SimpMessagingTemplate messagingTemplate;

    public ChatWebSocketController(
            ChatMessageService chatMessageService,
            SimpMessagingTemplate messagingTemplate
    ) {
        this.chatMessageService = chatMessageService;
        this.messagingTemplate = messagingTemplate;
    }

    @MessageMapping("/projects/{projectId}/chat")
    public void send(
            Principal principal,
            @DestinationVariable Long projectId,
            ChatMessageRequest request
    ) {
        ChatMessageResponse response = chatMessageService.send(principal.getName(), projectId, request);
        messagingTemplate.convertAndSend("/topic/projects/" + projectId + "/chat", response);
    }
}
