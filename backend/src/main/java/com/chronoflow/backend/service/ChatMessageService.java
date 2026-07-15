package com.chronoflow.backend.service;

import com.chronoflow.backend.dto.ChatMessageRequest;
import com.chronoflow.backend.dto.ChatMessageResponse;
import com.chronoflow.backend.exception.InvalidChatMessageException;
import com.chronoflow.backend.model.ChatMessage;
import com.chronoflow.backend.model.Project;
import com.chronoflow.backend.model.User;
import com.chronoflow.backend.repository.ChatMessageRepository;
import com.chronoflow.backend.repository.UserRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

@Service
public class ChatMessageService {

    static final int PAGE_SIZE = 10;
    static final int MAX_MESSAGE_LENGTH = 2000;

    private final ChatMessageRepository chatMessageRepository;
    private final UserRepository userRepository;
    private final ProjectAccessService projectAccessService;

    public ChatMessageService(
            ChatMessageRepository chatMessageRepository,
            UserRepository userRepository,
            ProjectAccessService projectAccessService
    ) {
        this.chatMessageRepository = chatMessageRepository;
        this.userRepository = userRepository;
        this.projectAccessService = projectAccessService;
    }

    /**
     * The latest page of messages for a project in chronological order.
     * When {@code before} (a message id cursor) is given, returns the page
     * of messages older than that message instead.
     */
    public List<ChatMessageResponse> getMessages(String email, Long projectId, Long before) {
        projectAccessService.requireMember(projectId, getUser(email).getId());

        Pageable page = PageRequest.of(0, PAGE_SIZE);
        List<ChatMessage> newestFirst = before == null
                ? chatMessageRepository.findByProjectIdOrderByIdDesc(projectId, page)
                : chatMessageRepository.findByProjectIdAndIdLessThanOrderByIdDesc(projectId, before, page);

        return newestFirst.reversed().stream().map(this::toResponse).toList();
    }

    public ChatMessageResponse send(String email, Long projectId, ChatMessageRequest request) {
        User sender = getUser(email);
        Project project = projectAccessService.requireMember(projectId, sender.getId());

        String message = request.message() == null ? "" : request.message().trim();
        if (message.isEmpty()) {
            throw new InvalidChatMessageException("Message must not be blank");
        }
        if (message.length() > MAX_MESSAGE_LENGTH) {
            throw new InvalidChatMessageException("Message must not exceed " + MAX_MESSAGE_LENGTH + " characters");
        }

        ChatMessage chatMessage = new ChatMessage();
        chatMessage.setMessage(message);
        chatMessage.setProject(project);
        chatMessage.setSender(sender);
        chatMessage.setCreatedAt(Instant.now());

        return toResponse(chatMessageRepository.save(chatMessage));
    }

    private User getUser(String email) {
        return userRepository.findByEmail(email).orElseThrow();
    }

    private ChatMessageResponse toResponse(ChatMessage chatMessage) {
        User sender = chatMessage.getSender();
        return new ChatMessageResponse(
                chatMessage.getId(),
                chatMessage.getMessage(),
                chatMessage.getProject().getId(),
                sender.getId(),
                sender.getFirstName(),
                sender.getLastName(),
                chatMessage.getCreatedAt()
        );
    }
}
