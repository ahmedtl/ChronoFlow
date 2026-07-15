package com.chronoflow.backend.repository;

import com.chronoflow.backend.model.Task;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface TaskRepository extends JpaRepository<Task, Long> {

    List<Task> findByUserId(Long userId);

    List<Task> findByUserIdAndStartTimeGreaterThanEqual(Long userId, Instant startTime);

    List<Task> findDistinctByProjectsIdIn(Collection<Long> projectIds);

    Optional<Task> findFirstByUserIdAndEndTimeIsNull(Long userId);
}
