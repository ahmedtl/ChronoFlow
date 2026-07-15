package com.chronoflow.backend.controller;

import com.chronoflow.backend.dto.ChatMessageResponse;
import com.chronoflow.backend.service.ChatMessageService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/projects/{projectId}/chat")
public class ChatController {

    private final ChatMessageService chatMessageService;

    public ChatController(ChatMessageService chatMessageService) {
        this.chatMessageService = chatMessageService;
    }

    @GetMapping("/messages")
    public ResponseEntity<List<ChatMessageResponse>> getMessages(
            Principal principal,
            @PathVariable Long projectId,
            @RequestParam(required = false) Long before
    ) {
        return ResponseEntity.ok(chatMessageService.getMessages(principal.getName(), projectId, before));
    }
}
