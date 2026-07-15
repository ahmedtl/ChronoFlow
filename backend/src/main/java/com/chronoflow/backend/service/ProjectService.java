package com.chronoflow.backend.service;

import com.chronoflow.backend.dto.ProjectMemberResponse;
import com.chronoflow.backend.dto.ProjectRequest;
import com.chronoflow.backend.dto.ProjectResponse;
import com.chronoflow.backend.dto.ProjectStatsResponse;
import com.chronoflow.backend.dto.ShareProjectRequest;
import com.chronoflow.backend.dto.UserEventResponse;
import com.chronoflow.backend.exception.InvalidParentProjectException;
import com.chronoflow.backend.exception.UserAlreadyInProjectException;
import com.chronoflow.backend.exception.UserNotFoundException;
import com.chronoflow.backend.model.Project;
import com.chronoflow.backend.model.ProjectRole;
import com.chronoflow.backend.model.ProjectUser;
import com.chronoflow.backend.model.Task;
import com.chronoflow.backend.model.User;
import com.chronoflow.backend.repository.ChatMessageRepository;
import com.chronoflow.backend.repository.NotificationRepository;
import com.chronoflow.backend.repository.ProjectRepository;
import com.chronoflow.backend.repository.TaskRepository;
import com.chronoflow.backend.repository.UserRepository;
import com.chronoflow.backend.util.EmailNormalizer;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class ProjectService {

    private final ProjectRepository projectRepository;
    private final TaskRepository taskRepository;
    private final UserRepository userRepository;
    private final ChatMessageRepository chatMessageRepository;
    private final NotificationRepository notificationRepository;
    private final ProjectAccessService projectAccessService;
    private final NotificationService notificationService;
    private final UserEventService userEventService;

    public ProjectService(
            ProjectRepository projectRepository,
            TaskRepository taskRepository,
            UserRepository userRepository,
            ChatMessageRepository chatMessageRepository,
            NotificationRepository notificationRepository,
            ProjectAccessService projectAccessService,
            NotificationService notificationService,
            UserEventService userEventService
    ) {
        this.projectRepository = projectRepository;
        this.taskRepository = taskRepository;
        this.userRepository = userRepository;
        this.chatMessageRepository = chatMessageRepository;
        this.notificationRepository = notificationRepository;
        this.projectAccessService = projectAccessService;
        this.notificationService = notificationService;
        this.userEventService = userEventService;
    }

    public ProjectResponse create(String email, ProjectRequest request) {
        User user = getUser(email);
        validateParent(request.parentProjectId(), null, user.getId());

        Project project = new Project();
        project.setName(request.name());
        project.setParentProjectId(request.parentProjectId());
        project.getMembers().add(membership(project, user, ProjectRole.OWNER));

        return toResponse(projectRepository.save(project));
    }

    public List<ProjectResponse> getAll(String email) {
        return projectAccessService.memberProjects(getUser(email).getId()).stream()
                .map(this::toResponse)
                .toList();
    }

    public ProjectResponse getById(String email, Long id) {
        return toResponse(projectAccessService.requireMember(id, getUser(email).getId()));
    }

    public ProjectResponse update(String email, Long id, ProjectRequest request) {
        Long userId = getUser(email).getId();
        Project project = projectAccessService.requireOwner(id, userId);
        validateParent(request.parentProjectId(), id, userId);

        project.setName(request.name());
        project.setParentProjectId(request.parentProjectId());

        return toResponse(projectRepository.save(project));
    }

    @Transactional
    public void delete(String email, Long id) {
        Long userId = getUser(email).getId();
        Project project = projectAccessService.requireOwner(id, userId);

        List<Project> subtree = collectSubtree(project, projectAccessService.ownedProjects(userId));
        Set<Long> subtreeIds = subtree.stream().map(Project::getId).collect(Collectors.toSet());

        List<Task> tasks = taskRepository.findDistinctByProjectsIdIn(subtreeIds);
        for (Task task : tasks) {
            task.getProjects().removeIf(p -> subtreeIds.contains(p.getId()));
        }
        taskRepository.saveAll(tasks);

        Set<Long> otherMemberIds = subtree.stream()
                .flatMap(p -> p.getMembers().stream())
                .map(pu -> pu.getUser().getId())
                .filter(memberId -> !memberId.equals(userId))
                .collect(Collectors.toSet());

        // Chat messages and notifications reference projects, so they must
        // go first or the project delete violates their foreign keys.
        chatMessageRepository.deleteByProjectIdIn(subtreeIds);
        notificationRepository.deleteByProjectIdIn(subtreeIds);

        projectRepository.deleteAll(subtree);

        userEventService.publish(otherMemberIds, UserEventResponse.PROJECT_DELETED);
    }

    public ProjectResponse share(String email, Long projectId, ShareProjectRequest request) {
        Project project = projectAccessService.requireOwner(projectId, getUser(email).getId());

        User target = userRepository.findByEmail(EmailNormalizer.normalize(request.email()))
                .orElseThrow(() -> new UserNotFoundException("User not found"));
        if (projectAccessService.isMember(projectId, target.getId())) {
            throw new UserAlreadyInProjectException("User already exists in project");
        }

        project.getMembers().add(membership(project, target, ProjectRole.MEMBER));
        Project saved = projectRepository.save(project);
        notificationService.notifyAddedToProject(target, saved);
        userEventService.publish(target.getId(), UserEventResponse.PROJECT_SHARED);
        return toResponse(saved);
    }

    /**
     * Total tracked time and task count for a project, including all of its
     * descendant subprojects visible to the user and the tasks of every
     * project member. A task associated with several projects of the subtree
     * is only counted once; a running task counts up to now.
     */
    public ProjectStatsResponse getStats(String email, Long id) {
        Long userId = getUser(email).getId();
        Project project = projectAccessService.requireMember(id, userId);

        List<Project> subtree = collectSubtree(project, projectAccessService.memberProjects(userId));
        Set<Long> subtreeIds = subtree.stream().map(Project::getId).collect(Collectors.toSet());

        List<Task> tasks = taskRepository.findDistinctByProjectsIdIn(subtreeIds);
        Instant now = Instant.now();
        long totalTrackedTimeMs = tasks.stream()
                .mapToLong(task -> {
                    Instant end = task.getEndTime() != null ? task.getEndTime() : now;
                    return Math.max(0, Duration.between(task.getStartTime(), end).toMillis());
                })
                .sum();

        return new ProjectStatsResponse(totalTrackedTimeMs, tasks.size());
    }

    private ProjectUser membership(Project project, User user, ProjectRole role) {
        ProjectUser projectUser = new ProjectUser();
        projectUser.setProject(project);
        projectUser.setUser(user);
        projectUser.setRole(role);
        return projectUser;
    }

    private List<Project> collectSubtree(Project project, List<Project> userProjects) {
        List<Project> subtree = new ArrayList<>(List.of(project));
        for (int i = 0; i < subtree.size(); i++) {
            Long parentId = subtree.get(i).getId();
            userProjects.stream()
                    .filter(p -> parentId.equals(p.getParentProjectId()))
                    .forEach(subtree::add);
        }
        return subtree;
    }

    private void validateParent(Long parentProjectId, Long projectId, Long userId) {
        if (parentProjectId == null) {
            return;
        }
        if (parentProjectId.equals(projectId)) {
            throw new InvalidParentProjectException("A project cannot be its own parent");
        }

        // Managing the project structure is owner-only, so a parent must be
        // a project the user owns, not one merely shared with them.
        List<Project> ownedProjects = projectAccessService.ownedProjects(userId);
        Project parent = ownedProjects.stream()
                .filter(p -> p.getId().equals(parentProjectId))
                .findFirst()
                .orElseThrow(() -> new InvalidParentProjectException("Parent project not found"));

        if (projectId == null) {
            return;
        }

        Map<Long, Long> parentByProjectId = new HashMap<>();
        for (Project p : ownedProjects) {
            parentByProjectId.put(p.getId(), p.getParentProjectId());
        }
        Long ancestorId = parent.getParentProjectId();
        while (ancestorId != null) {
            if (ancestorId.equals(projectId)) {
                throw new InvalidParentProjectException("Circular parent-child relationships are not allowed");
            }
            ancestorId = parentByProjectId.get(ancestorId);
        }
    }

    private User getUser(String email) {
        return userRepository.findByEmail(email).orElseThrow();
    }

    private ProjectResponse toResponse(Project project) {
        List<ProjectMemberResponse> members = project.getMembers().stream()
                .sorted(Comparator
                        .comparing((ProjectUser pu) -> pu.getRole() != ProjectRole.OWNER)
                        .thenComparing(pu -> pu.getUser().getId()))
                .map(pu -> new ProjectMemberResponse(
                        pu.getUser().getId(),
                        pu.getUser().getFirstName(),
                        pu.getUser().getLastName(),
                        pu.getUser().getEmail(),
                        pu.getRole()
                ))
                .toList();
        return new ProjectResponse(project.getId(), project.getName(), project.getParentProjectId(), members);
    }
}
