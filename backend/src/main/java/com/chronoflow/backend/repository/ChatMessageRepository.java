package com.chronoflow.backend.repository;

import com.chronoflow.backend.model.ChatMessage;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    List<ChatMessage> findByProjectIdOrderByIdDesc(Long projectId, Pageable pageable);

    List<ChatMessage> findByProjectIdAndIdLessThanOrderByIdDesc(Long projectId, Long id, Pageable pageable);

    void deleteByProjectIdIn(Collection<Long> projectIds);
}
