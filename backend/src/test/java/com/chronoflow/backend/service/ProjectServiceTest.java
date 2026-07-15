package com.chronoflow.backend.service;

import com.chronoflow.backend.dto.ProjectMemberResponse;
import com.chronoflow.backend.dto.ProjectRequest;
import com.chronoflow.backend.dto.ProjectResponse;
import com.chronoflow.backend.dto.ProjectStatsResponse;
import com.chronoflow.backend.dto.ShareProjectRequest;
import com.chronoflow.backend.dto.UserEventResponse;
import com.chronoflow.backend.exception.InvalidParentProjectException;
import com.chronoflow.backend.exception.ProjectAccessDeniedException;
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
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProjectServiceTest {

    private static final String EMAIL = "john@example.com";
    private static final Long USER_ID = 1L;

    @Mock
    private ProjectRepository projectRepository;

    @Mock
    private TaskRepository taskRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private ChatMessageRepository chatMessageRepository;

    @Mock
    private NotificationRepository notificationRepository;

    @Mock
    private ProjectAccessService projectAccessService;

    @Mock
    private NotificationService notificationService;

    @Mock
    private UserEventService userEventService;

    @InjectMocks
    private ProjectService projectService;

    private User owner;

    @BeforeEach
    void mockAuthenticatedUser() {
        owner = user(USER_ID, EMAIL, "John", "Doe");
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(owner));
    }

    private User user(Long id, String email, String firstName, String lastName) {
        User user = new User();
        user.setId(id);
        user.setEmail(email);
        user.setFirstName(firstName);
        user.setLastName(lastName);
        return user;
    }

    private Project project(Long id, String name, Long parentProjectId) {
        Project project = new Project();
        project.setId(id);
        project.setName(name);
        project.setParentProjectId(parentProjectId);
        addMember(project, owner, ProjectRole.OWNER);
        return project;
    }

    private void addMember(Project project, User user, ProjectRole role) {
        ProjectUser membership = new ProjectUser();
        membership.setProject(project);
        membership.setUser(user);
        membership.setRole(role);
        project.getMembers().add(membership);
    }

    private ProjectMemberResponse ownerMember() {
        return new ProjectMemberResponse(USER_ID, "John", "Doe", EMAIL, ProjectRole.OWNER);
    }

    @Test
    void create_savesRootProject_withCreatorAsOwner() {
        when(projectRepository.save(any(Project.class))).thenAnswer(invocation -> {
            Project project = invocation.getArgument(0);
            project.setId(10L);
            return project;
        });

        ProjectResponse response = projectService.create(EMAIL, new ProjectRequest("University", null));

        assertThat(response.id()).isEqualTo(10L);
        assertThat(response.name()).isEqualTo("University");
        assertThat(response.parentProjectId()).isNull();
        assertThat(response.members()).containsExactly(ownerMember());

        ArgumentCaptor<Project> projectCaptor = ArgumentCaptor.forClass(Project.class);
        verify(projectRepository).save(projectCaptor.capture());
        ProjectUser membership = projectCaptor.getValue().getMembers().iterator().next();
        assertThat(membership.getUser()).isEqualTo(owner);
        assertThat(membership.getRole()).isEqualTo(ProjectRole.OWNER);
    }

    @Test
    void create_savesSubproject_whenParentIsOwnedByUser() {
        when(projectAccessService.ownedProjects(USER_ID))
                .thenReturn(List.of(project(5L, "University", null)));
        when(projectRepository.save(any(Project.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ProjectResponse response = projectService.create(EMAIL, new ProjectRequest("SE2", 5L));

        assertThat(response.parentProjectId()).isEqualTo(5L);
    }

    @Test
    void create_throws_whenParentIsNotOwnedByUser() {
        when(projectAccessService.ownedProjects(USER_ID)).thenReturn(List.of());

        assertThatThrownBy(() -> projectService.create(EMAIL, new ProjectRequest("SE2", 5L)))
                .isInstanceOf(InvalidParentProjectException.class);

        verify(projectRepository, never()).save(any(Project.class));
    }

    @Test
    void getAll_returnsAllProjectsTheUserBelongsTo() {
        when(projectAccessService.memberProjects(USER_ID))
                .thenReturn(List.of(project(1L, "University", null), project(2L, "SE2", 1L)));

        List<ProjectResponse> responses = projectService.getAll(EMAIL);

        assertThat(responses).containsExactly(
                new ProjectResponse(1L, "University", null, List.of(ownerMember())),
                new ProjectResponse(2L, "SE2", 1L, List.of(ownerMember()))
        );
    }

    @Test
    void getById_returnsProject_withMembersSortedOwnerFirst() {
        Project project = project(1L, "University", null);
        User member = user(2L, "jane@example.com", "Jane", "Roe");
        addMember(project, member, ProjectRole.MEMBER);
        when(projectAccessService.requireMember(1L, USER_ID)).thenReturn(project);

        ProjectResponse response = projectService.getById(EMAIL, 1L);

        assertThat(response.members()).containsExactly(
                ownerMember(),
                new ProjectMemberResponse(2L, "Jane", "Roe", "jane@example.com", ProjectRole.MEMBER)
        );
    }

    @Test
    void getById_propagatesAccessDenied_whenUserIsNotAMember() {
        when(projectAccessService.requireMember(1L, USER_ID))
                .thenThrow(new ProjectAccessDeniedException("You do not have access to this project"));

        assertThatThrownBy(() -> projectService.getById(EMAIL, 1L))
                .isInstanceOf(ProjectAccessDeniedException.class);
    }

    @Test
    void update_updatesNameAndParent_whenUserIsOwner() {
        Project project = project(2L, "SE2", null);
        when(projectAccessService.requireOwner(2L, USER_ID)).thenReturn(project);
        when(projectAccessService.ownedProjects(USER_ID))
                .thenReturn(List.of(project(1L, "University", null), project));
        when(projectRepository.save(any(Project.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ProjectResponse response = projectService.update(EMAIL, 2L, new ProjectRequest("SE2 Lecture", 1L));

        assertThat(response).isEqualTo(
                new ProjectResponse(2L, "SE2 Lecture", 1L, List.of(ownerMember())));
    }

    @Test
    void update_propagatesAccessDenied_whenUserIsOnlyAMember() {
        when(projectAccessService.requireOwner(2L, USER_ID))
                .thenThrow(new ProjectAccessDeniedException("Only the project owner can perform this action"));

        assertThatThrownBy(() -> projectService.update(EMAIL, 2L, new ProjectRequest("SE2", null)))
                .isInstanceOf(ProjectAccessDeniedException.class);

        verify(projectRepository, never()).save(any(Project.class));
    }

    @Test
    void update_throws_whenProjectIsItsOwnParent() {
        when(projectAccessService.requireOwner(1L, USER_ID))
                .thenReturn(project(1L, "University", null));

        assertThatThrownBy(() -> projectService.update(EMAIL, 1L, new ProjectRequest("University", 1L)))
                .isInstanceOf(InvalidParentProjectException.class)
                .hasMessage("A project cannot be its own parent");

        verify(projectRepository, never()).save(any(Project.class));
    }

    @Test
    void update_throws_whenNewParentIsADescendant() {
        // Tree: 1 -> 2 -> 3; moving 1 under 3 would create a cycle
        when(projectAccessService.requireOwner(1L, USER_ID))
                .thenReturn(project(1L, "A", null));
        when(projectAccessService.ownedProjects(USER_ID))
                .thenReturn(List.of(project(1L, "A", null), project(2L, "B", 1L), project(3L, "C", 2L)));

        assertThatThrownBy(() -> projectService.update(EMAIL, 1L, new ProjectRequest("A", 3L)))
                .isInstanceOf(InvalidParentProjectException.class)
                .hasMessage("Circular parent-child relationships are not allowed");

        verify(projectRepository, never()).save(any(Project.class));
    }

    @Test
    void delete_deletesProjectAndAllDescendants() {
        Project root = project(1L, "A", null);
        Project child = project(2L, "B", 1L);
        Project grandchild = project(3L, "C", 2L);
        Project unrelated = project(4L, "D", null);
        when(projectAccessService.requireOwner(1L, USER_ID)).thenReturn(root);
        when(projectAccessService.ownedProjects(USER_ID))
                .thenReturn(List.of(root, child, grandchild, unrelated));

        projectService.delete(EMAIL, 1L);

        ArgumentCaptor<List<Project>> deletedCaptor = ArgumentCaptor.forClass(List.class);
        verify(projectRepository).deleteAll(deletedCaptor.capture());
        assertThat(deletedCaptor.getValue()).containsExactlyInAnyOrder(root, child, grandchild);
    }

    @Test
    void delete_notifiesTheOtherMembers_butNotTheDeletingOwner() {
        Project root = project(1L, "A", null);
        addMember(root, user(2L, "jane@example.com", "Jane", "Roe"), ProjectRole.MEMBER);
        when(projectAccessService.requireOwner(1L, USER_ID)).thenReturn(root);
        when(projectAccessService.ownedProjects(USER_ID)).thenReturn(List.of(root));

        projectService.delete(EMAIL, 1L);

        verify(userEventService).publish(Set.of(2L), UserEventResponse.PROJECT_DELETED);
    }

    @Test
    void delete_removesChatMessagesAndNotificationsOfTheSubtree() {
        Project root = project(1L, "A", null);
        Project child = project(2L, "B", 1L);
        when(projectAccessService.requireOwner(1L, USER_ID)).thenReturn(root);
        when(projectAccessService.ownedProjects(USER_ID)).thenReturn(List.of(root, child));

        projectService.delete(EMAIL, 1L);

        verify(chatMessageRepository).deleteByProjectIdIn(Set.of(1L, 2L));
        verify(notificationRepository).deleteByProjectIdIn(Set.of(1L, 2L));
    }

    @Test
    void delete_propagatesAccessDenied_whenUserIsOnlyAMember() {
        when(projectAccessService.requireOwner(1L, USER_ID))
                .thenThrow(new ProjectAccessDeniedException("Only the project owner can perform this action"));

        assertThatThrownBy(() -> projectService.delete(EMAIL, 1L))
                .isInstanceOf(ProjectAccessDeniedException.class);

        verify(projectRepository, never()).deleteAll(any());
    }

    private Task task(Long id, User user, Instant startTime, Instant endTime, Project... projects) {
        Task task = new Task();
        task.setId(id);
        task.setName("Task " + id);
        task.setStartTime(startTime);
        task.setEndTime(endTime);
        task.setUser(user);
        task.getProjects().addAll(List.of(projects));
        return task;
    }

    @Test
    void delete_removesDeletedSubtreeProjectsFromAllUsersTasks() {
        Project root = project(1L, "A", null);
        Project child = project(2L, "B", 1L);
        Project kept = project(9L, "Keep", null);
        when(projectAccessService.requireOwner(1L, USER_ID)).thenReturn(root);
        when(projectAccessService.ownedProjects(USER_ID)).thenReturn(List.of(root, child, kept));

        Instant start = Instant.parse("2026-07-04T09:00:00Z");
        User member = user(2L, "jane@example.com", "Jane", "Roe");
        Task membersTask = task(10L, member, start, start.plusSeconds(600), child, kept);
        when(taskRepository.findDistinctByProjectsIdIn(anyCollection()))
                .thenReturn(List.of(membersTask));

        projectService.delete(EMAIL, 1L);

        assertThat(membersTask.getProjects()).extracting(Project::getId).containsExactly(9L);
        verify(taskRepository).saveAll(List.of(membersTask));
        verify(projectRepository).deleteAll(List.of(root, child));
    }

    @Test
    void share_addsUserAsMember_whenSharedByOwner() {
        Project project = project(1L, "University", null);
        User target = user(2L, "jane@example.com", "Jane", "Roe");
        when(projectAccessService.requireOwner(1L, USER_ID)).thenReturn(project);
        when(userRepository.findByEmail("jane@example.com")).thenReturn(Optional.of(target));
        when(projectAccessService.isMember(1L, 2L)).thenReturn(false);
        when(projectRepository.save(any(Project.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ProjectResponse response = projectService.share(EMAIL, 1L, new ShareProjectRequest("jane@example.com"));

        assertThat(response.members()).containsExactly(
                ownerMember(),
                new ProjectMemberResponse(2L, "Jane", "Roe", "jane@example.com", ProjectRole.MEMBER)
        );
        assertThat(project.getMembers())
                .filteredOn(pu -> pu.getUser().equals(target))
                .allSatisfy(pu -> assertThat(pu.getRole()).isEqualTo(ProjectRole.MEMBER));
        verify(notificationService).notifyAddedToProject(target, project);
        verify(userEventService).publish(2L, UserEventResponse.PROJECT_SHARED);
    }

    @Test
    void share_normalizesEmail_soCapitalizationFindsTheUser() {
        Project project = project(1L, "University", null);
        User target = user(2L, "jane@example.com", "Jane", "Roe");
        when(projectAccessService.requireOwner(1L, USER_ID)).thenReturn(project);
        when(userRepository.findByEmail("jane@example.com")).thenReturn(Optional.of(target));
        when(projectAccessService.isMember(1L, 2L)).thenReturn(false);
        when(projectRepository.save(any(Project.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ProjectResponse response =
                projectService.share(EMAIL, 1L, new ShareProjectRequest("  Jane@Example.COM  "));

        assertThat(response.members()).contains(
                new ProjectMemberResponse(2L, "Jane", "Roe", "jane@example.com", ProjectRole.MEMBER)
        );
        verify(userRepository).findByEmail("jane@example.com");
        verify(notificationService).notifyAddedToProject(target, project);
    }

    @Test
    void share_doesNotNotify_whenSharingFails() {
        Project project = project(1L, "University", null);
        when(projectAccessService.requireOwner(1L, USER_ID)).thenReturn(project);
        when(userRepository.findByEmail("ghost@example.com")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> projectService.share(EMAIL, 1L, new ShareProjectRequest("ghost@example.com")))
                .isInstanceOf(UserNotFoundException.class);
        verify(notificationService, never()).notifyAddedToProject(any(), any());
    }

    @Test
    void share_propagatesAccessDenied_whenSharedByAMember() {
        when(projectAccessService.requireOwner(1L, USER_ID))
                .thenThrow(new ProjectAccessDeniedException("Only the project owner can perform this action"));

        assertThatThrownBy(() -> projectService.share(EMAIL, 1L, new ShareProjectRequest("jane@example.com")))
                .isInstanceOf(ProjectAccessDeniedException.class);

        verify(projectRepository, never()).save(any(Project.class));
    }

    @Test
    void share_throws_whenEmailDoesNotExist() {
        when(projectAccessService.requireOwner(1L, USER_ID)).thenReturn(project(1L, "University", null));
        when(userRepository.findByEmail("ghost@example.com")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> projectService.share(EMAIL, 1L, new ShareProjectRequest("ghost@example.com")))
                .isInstanceOf(UserNotFoundException.class)
                .hasMessage("User not found");

        verify(projectRepository, never()).save(any(Project.class));
    }

    @Test
    void share_throws_whenUserAlreadyBelongsToProject() {
        User target = user(2L, "jane@example.com", "Jane", "Roe");
        when(projectAccessService.requireOwner(1L, USER_ID)).thenReturn(project(1L, "University", null));
        when(userRepository.findByEmail("jane@example.com")).thenReturn(Optional.of(target));
        when(projectAccessService.isMember(1L, 2L)).thenReturn(true);

        assertThatThrownBy(() -> projectService.share(EMAIL, 1L, new ShareProjectRequest("jane@example.com")))
                .isInstanceOf(UserAlreadyInProjectException.class)
                .hasMessage("User already exists in project");

        verify(projectRepository, never()).save(any(Project.class));
    }

    @Test
    void getStats_aggregatesTheWholeSubtree_countingSharedTasksOnce() {
        // P(1) has children A(2) and B(3); one task is linked to both A and B.
        // The repository query is distinct, so the task arrives once and its
        // hour must be counted once toward P's total.
        Project parent = project(1L, "P", null);
        when(projectAccessService.requireMember(1L, USER_ID)).thenReturn(parent);
        when(projectAccessService.memberProjects(USER_ID))
                .thenReturn(List.of(parent, project(2L, "A", 1L), project(3L, "B", 1L)));

        Instant start = Instant.parse("2026-07-04T09:00:00Z");
        Task shared = task(10L, owner, start, start.plusSeconds(3600),
                project(2L, "A", 1L), project(3L, "B", 1L));
        when(taskRepository.findDistinctByProjectsIdIn(anyCollection()))
                .thenReturn(List.of(shared));

        ProjectStatsResponse stats = projectService.getStats(EMAIL, 1L);

        assertThat(stats.totalTrackedTimeMs()).isEqualTo(3_600_000L);
        assertThat(stats.taskCount()).isEqualTo(1);

        ArgumentCaptor<Collection<Long>> idsCaptor = ArgumentCaptor.forClass(Collection.class);
        verify(taskRepository).findDistinctByProjectsIdIn(idsCaptor.capture());
        assertThat(idsCaptor.getValue()).containsExactlyInAnyOrder(1L, 2L, 3L);
    }

    @Test
    void getStats_includesTasksOfOtherProjectMembers() {
        Project root = project(1L, "A", null);
        when(projectAccessService.requireMember(1L, USER_ID)).thenReturn(root);
        when(projectAccessService.memberProjects(USER_ID)).thenReturn(List.of(root));

        Instant start = Instant.parse("2026-07-04T09:00:00Z");
        User member = user(2L, "jane@example.com", "Jane", "Roe");
        Task mine = task(10L, owner, start, start.plusSeconds(600), root);
        Task theirs = task(11L, member, start, start.plusSeconds(600), root);
        when(taskRepository.findDistinctByProjectsIdIn(eq(Set.of(1L))))
                .thenReturn(List.of(mine, theirs));

        ProjectStatsResponse stats = projectService.getStats(EMAIL, 1L);

        assertThat(stats.taskCount()).isEqualTo(2);
        assertThat(stats.totalTrackedTimeMs()).isEqualTo(1_200_000L);
    }

    @Test
    void getStats_countsARunningTaskUpToNow() {
        Project root = project(1L, "A", null);
        when(projectAccessService.requireMember(1L, USER_ID)).thenReturn(root);
        when(projectAccessService.memberProjects(USER_ID)).thenReturn(List.of(root));

        Task running = task(10L, owner, Instant.now().minusSeconds(60), null, root);
        when(taskRepository.findDistinctByProjectsIdIn(eq(Set.of(1L))))
                .thenReturn(List.of(running));

        ProjectStatsResponse stats = projectService.getStats(EMAIL, 1L);

        assertThat(stats.taskCount()).isEqualTo(1);
        assertThat(stats.totalTrackedTimeMs()).isBetween(60_000L, 120_000L);
    }

    @Test
    void getStats_propagatesAccessDenied_whenUserIsNotAMember() {
        when(projectAccessService.requireMember(1L, USER_ID))
                .thenThrow(new ProjectAccessDeniedException("You do not have access to this project"));

        assertThatThrownBy(() -> projectService.getStats(EMAIL, 1L))
                .isInstanceOf(ProjectAccessDeniedException.class);
    }
}
