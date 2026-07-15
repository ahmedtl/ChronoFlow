package com.chronoflow.backend.service;

import com.chronoflow.backend.dto.MemberTimeResponse;
import com.chronoflow.backend.dto.PagedTasksResponse;
import com.chronoflow.backend.dto.TaskRequest;
import com.chronoflow.backend.dto.TaskResponse;
import com.chronoflow.backend.dto.UserEventResponse;
import com.chronoflow.backend.exception.InvalidTaskProjectException;
import com.chronoflow.backend.exception.InvalidTaskTimeException;
import com.chronoflow.backend.exception.TaskAccessDeniedException;
import com.chronoflow.backend.exception.TaskNotFoundException;
import com.chronoflow.backend.model.Project;
import com.chronoflow.backend.model.Task;
import com.chronoflow.backend.model.User;
import com.chronoflow.backend.repository.TaskRepository;
import com.chronoflow.backend.repository.UserRepository;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class TaskService {

    private static final int DEFAULT_PAGE_SIZE = 6;

    private final TaskRepository taskRepository;
    private final UserRepository userRepository;
    private final ProjectAccessService projectAccessService;
    private final UserEventService userEventService;

    public TaskService(
            TaskRepository taskRepository,
            UserRepository userRepository,
            ProjectAccessService projectAccessService,
            UserEventService userEventService
    ) {
        this.taskRepository = taskRepository;
        this.userRepository = userRepository;
        this.projectAccessService = projectAccessService;
        this.userEventService = userEventService;
    }

    public TaskResponse create(String email, TaskRequest request) {
        User user = getUser(email);
        validateTimes(request);

        Task task = new Task();
        task.setName(request.name());
        task.setStartTime(request.startTime());
        task.setEndTime(request.endTime());
        task.setUser(user);
        task.setProjects(resolveProjects(request.projectIds(), user.getId()));

        TaskResponse response = toResponse(taskRepository.save(task));
        publishTasksChanged(task.getProjects(), user.getId());
        return response;
    }

    /** Only tasks the user created themselves. */
    public List<TaskResponse> getOwn(String email) {
        return taskRepository.findByUserId(getUser(email).getId()).stream()
                .sorted(Comparator.comparing(Task::getId))
                .map(this::toResponse)
                .toList();
    }

    /** Own tasks plus all tasks in projects shared with the user. */
    public List<TaskResponse> getAll(String email) {
        return ownAndSharedTasks(getUser(email).getId()).stream()
                .sorted(Comparator.comparing(Task::getId))
                .map(this::toResponse)
                .toList();
    }

    /** The user's single running task (no end time), or null if none. */
    public TaskResponse getRunningTask(String email) {
        return taskRepository.findFirstByUserIdAndEndTimeIsNull(getUser(email).getId())
                .map(this::toResponse)
                .orElse(null);
    }

    /**
     * A page of tasks, newest first, with pagination metadata and summaries
     * (total tracked time and per-member totals) over the whole filtered set.
     *
     * <p>When {@code projectId} is given, tasks come from that project and its
     * visible subprojects; otherwise {@code scope == "own"} limits them to the
     * user's own tasks and anything else includes tasks of shared projects.
     * The {@code from}/{@code to} instant bounds ({@code to} exclusive) and the
     * {@code userIdFilter} are optional.
     */
    public PagedTasksResponse getTasksPage(
            String email,
            String scope,
            Long projectId,
            Instant from,
            Instant to,
            Long userIdFilter,
            int page,
            int size
    ) {
        Long userId = getUser(email).getId();

        List<Task> candidates;
        if (projectId != null) {
            Set<Long> subtreeIds = projectAccessService.visibleSubtreeIds(projectId, userId);
            candidates = taskRepository.findDistinctByProjectsIdIn(subtreeIds);
        } else if ("own".equals(scope)) {
            candidates = taskRepository.findByUserId(userId);
        } else {
            candidates = ownAndSharedTasks(userId);
        }

        List<Task> filtered = candidates.stream()
                .filter(task -> from == null || !task.getStartTime().isBefore(from))
                .filter(task -> to == null || task.getStartTime().isBefore(to))
                .filter(task -> userIdFilter == null || task.getUser().getId().equals(userIdFilter))
                .sorted(Comparator.comparing(Task::getStartTime)
                        .thenComparing(Task::getId)
                        .reversed())
                .toList();

        Instant now = Instant.now();
        long totalTrackedTimeMs = filtered.stream()
                .mapToLong(task -> trackedMs(task, now))
                .sum();

        List<MemberTimeResponse> memberTotals = filtered.stream()
                .collect(Collectors.groupingBy(
                        task -> task.getUser().getId(),
                        LinkedHashMap::new,
                        Collectors.summingLong(task -> trackedMs(task, now))))
                .entrySet().stream()
                .map(entry -> new MemberTimeResponse(entry.getKey(), entry.getValue()))
                .toList();

        int pageSize = size > 0 ? size : DEFAULT_PAGE_SIZE;
        int pageNumber = Math.max(0, page);
        int totalElements = filtered.size();
        int totalPages = totalElements == 0 ? 0 : (int) Math.ceil((double) totalElements / pageSize);

        int fromIndex = Math.min(pageNumber * pageSize, totalElements);
        int toIndex = Math.min(fromIndex + pageSize, totalElements);
        List<TaskResponse> content = filtered.subList(fromIndex, toIndex).stream()
                .map(this::toResponse)
                .toList();

        return new PagedTasksResponse(
                content,
                pageNumber,
                pageSize,
                totalElements,
                totalPages,
                pageNumber == 0,
                pageNumber >= totalPages - 1,
                totalTrackedTimeMs,
                memberTotals
        );
    }

    public TaskResponse getById(String email, Long id) {
        return toResponse(getVisibleTask(id, getUser(email).getId()));
    }

    public TaskResponse update(String email, Long id, TaskRequest request) {
        User user = getUser(email);
        Task task = getModifiableTask(id, user.getId());
        validateTimes(request);

        // Members of projects the task is removed from need the event too.
        Set<Project> affectedProjects = new HashSet<>(task.getProjects());

        task.setName(request.name());
        task.setStartTime(request.startTime());
        task.setEndTime(request.endTime());
        task.setProjects(resolveProjects(request.projectIds(), user.getId()));
        affectedProjects.addAll(task.getProjects());

        TaskResponse response = toResponse(taskRepository.save(task));
        publishTasksChanged(affectedProjects, user.getId());
        return response;
    }

    public void delete(String email, Long id) {
        User user = getUser(email);
        Task task = getModifiableTask(id, user.getId());
        Set<Project> affectedProjects = new HashSet<>(task.getProjects());
        taskRepository.delete(task);
        publishTasksChanged(affectedProjects, user.getId());
    }

    private void validateTimes(TaskRequest request) {
        if (request.endTime() != null && request.endTime().isBefore(request.startTime())) {
            throw new InvalidTaskTimeException("End time must not be before start time");
        }
    }

    private Set<Project> resolveProjects(List<Long> projectIds, Long userId) {
        if (projectIds == null || projectIds.isEmpty()) {
            return new HashSet<>();
        }
        Set<Long> distinctIds = new HashSet<>(projectIds);
        List<Project> projects = projectAccessService.memberProjectsByIds(distinctIds, userId);
        if (projects.size() != distinctIds.size()) {
            throw new InvalidTaskProjectException("One or more projects were not found");
        }
        return new HashSet<>(projects);
    }

    /** A task the user may see: their own, or one in a project shared with them. */
    private Task getVisibleTask(Long id, Long userId) {
        Task task = taskRepository.findById(id)
                .orElseThrow(() -> new TaskNotFoundException("Task not found"));
        if (!task.getUser().getId().equals(userId) && !sharesProjectWith(task, userId)) {
            throw new TaskNotFoundException("Task not found");
        }
        return task;
    }

    /** A task the user may modify: only tasks they created themselves. */
    private Task getModifiableTask(Long id, Long userId) {
        Task task = getVisibleTask(id, userId);
        if (!task.getUser().getId().equals(userId)) {
            throw new TaskAccessDeniedException("You can only modify your own tasks");
        }
        return task;
    }

    private boolean sharesProjectWith(Task task, Long userId) {
        Set<Long> projectIds = task.getProjects().stream()
                .map(Project::getId)
                .collect(Collectors.toSet());
        return projectAccessService.isMemberOfAny(projectIds, userId);
    }

    /** Tells the other members of the task's projects that tasks changed. */
    private void publishTasksChanged(Set<Project> projects, Long actorId) {
        Set<Long> otherMemberIds = projects.stream()
                .flatMap(project -> project.getMembers().stream())
                .map(member -> member.getUser().getId())
                .filter(memberId -> !memberId.equals(actorId))
                .collect(Collectors.toSet());
        userEventService.publish(otherMemberIds, UserEventResponse.TASKS_CHANGED);
    }

    /** All tasks the user may view: their own plus those in shared projects. */
    private List<Task> ownAndSharedTasks(Long userId) {
        Map<Long, Task> tasksById = new LinkedHashMap<>();
        for (Task task : taskRepository.findByUserId(userId)) {
            tasksById.put(task.getId(), task);
        }
        Set<Long> memberProjectIds = projectAccessService.memberProjects(userId).stream()
                .map(Project::getId)
                .collect(Collectors.toSet());
        if (!memberProjectIds.isEmpty()) {
            for (Task task : taskRepository.findDistinctByProjectsIdIn(memberProjectIds)) {
                tasksById.putIfAbsent(task.getId(), task);
            }
        }
        return new ArrayList<>(tasksById.values());
    }

    /** Elapsed milliseconds of a task; a running task counts up to now. */
    private long trackedMs(Task task, Instant now) {
        Instant end = task.getEndTime() != null ? task.getEndTime() : now;
        return Math.max(0, Duration.between(task.getStartTime(), end).toMillis());
    }

    private User getUser(String email) {
        return userRepository.findByEmail(email).orElseThrow();
    }

    private TaskResponse toResponse(Task task) {
        List<Long> projectIds = task.getProjects().stream()
                .map(Project::getId)
                .sorted()
                .toList();
        return new TaskResponse(
                task.getId(),
                task.getName(),
                task.getStartTime(),
                task.getEndTime(),
                projectIds,
                task.getUser().getId()
        );
    }
}
