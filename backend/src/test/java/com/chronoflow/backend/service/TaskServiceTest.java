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
import com.chronoflow.backend.model.ProjectRole;
import com.chronoflow.backend.model.ProjectUser;
import com.chronoflow.backend.model.Task;
import com.chronoflow.backend.model.User;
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
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TaskServiceTest {

    private static final String EMAIL = "john@example.com";
    private static final Long USER_ID = 1L;
    private static final Instant START = Instant.parse("2026-07-04T09:00:00Z");
    private static final Instant END = Instant.parse("2026-07-04T10:00:00Z");

    @Mock
    private TaskRepository taskRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private ProjectAccessService projectAccessService;

    @Mock
    private UserEventService userEventService;

    @InjectMocks
    private TaskService taskService;

    private User owner;
    private User otherUser;

    @BeforeEach
    void mockAuthenticatedUser() {
        owner = new User();
        owner.setId(USER_ID);
        owner.setEmail(EMAIL);
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(owner));

        otherUser = new User();
        otherUser.setId(2L);
        otherUser.setEmail("jane@example.com");
    }

    private Project project(Long id, String name) {
        Project project = new Project();
        project.setId(id);
        project.setName(name);
        return project;
    }

    private void addMember(Project project, User user) {
        ProjectUser membership = new ProjectUser();
        membership.setProject(project);
        membership.setUser(user);
        membership.setRole(ProjectRole.MEMBER);
        project.getMembers().add(membership);
    }

    private Task task(Long id, String name, Instant startTime, Instant endTime, Project... projects) {
        return taskOf(owner, id, name, startTime, endTime, projects);
    }

    private Task taskOf(User user, Long id, String name, Instant startTime, Instant endTime, Project... projects) {
        Task task = new Task();
        task.setId(id);
        task.setName(name);
        task.setStartTime(startTime);
        task.setEndTime(endTime);
        task.setUser(user);
        task.getProjects().addAll(Set.of(projects));
        return task;
    }

    @Test
    void create_savesTask_withProjectsTheUserBelongsTo() {
        when(projectAccessService.memberProjectsByIds(Set.of(5L, 6L), USER_ID))
                .thenReturn(List.of(project(5L, "A"), project(6L, "B")));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> {
            Task task = invocation.getArgument(0);
            task.setId(10L);
            return task;
        });

        TaskResponse response =
                taskService.create(EMAIL, new TaskRequest("Write report", START, END, List.of(5L, 6L)));

        assertThat(response.id()).isEqualTo(10L);
        assertThat(response.name()).isEqualTo("Write report");
        assertThat(response.projectIds()).containsExactly(5L, 6L);
        assertThat(response.userId()).isEqualTo(USER_ID);

        ArgumentCaptor<Task> taskCaptor = ArgumentCaptor.forClass(Task.class);
        verify(taskRepository).save(taskCaptor.capture());
        assertThat(taskCaptor.getValue().getUser()).isEqualTo(owner);
    }

    @Test
    void create_allowsTaskInASharedProject_whereUserIsOnlyAMember() {
        // project 7 is owned by someone else and merely shared with the user
        when(projectAccessService.memberProjectsByIds(Set.of(7L), USER_ID))
                .thenReturn(List.of(project(7L, "Shared")));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TaskResponse response =
                taskService.create(EMAIL, new TaskRequest("Team work", START, END, List.of(7L)));

        assertThat(response.projectIds()).containsExactly(7L);
    }

    @Test
    void create_savesRunningTask_withoutEndTimeAndProjects() {
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TaskResponse response =
                taskService.create(EMAIL, new TaskRequest("Focus session", START, null, null));

        assertThat(response.endTime()).isNull();
        assertThat(response.projectIds()).isEmpty();
        verify(projectAccessService, never()).memberProjectsByIds(anyCollection(), any());
    }

    @Test
    void create_throws_whenEndTimeIsBeforeStartTime() {
        assertThatThrownBy(() ->
                taskService.create(EMAIL, new TaskRequest("Broken", END, START, null)))
                .isInstanceOf(InvalidTaskTimeException.class);

        verify(taskRepository, never()).save(any(Task.class));
    }

    @Test
    void create_allowsEndTimeEqualToStartTime() {
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        assertThatCode(() ->
                taskService.create(EMAIL, new TaskRequest("Instant task", START, START, null)))
                .doesNotThrowAnyException();
    }

    @Test
    void create_throws_whenAProjectIsNotAccessibleToUser() {
        when(projectAccessService.memberProjectsByIds(Set.of(5L, 99L), USER_ID))
                .thenReturn(List.of(project(5L, "A")));

        assertThatThrownBy(() ->
                taskService.create(EMAIL, new TaskRequest("Write report", START, END, List.of(5L, 99L))))
                .isInstanceOf(InvalidTaskProjectException.class);

        verify(taskRepository, never()).save(any(Task.class));
    }

    @Test
    void create_notifiesTheOtherProjectMembersOfTheChange() {
        Project shared = project(5L, "Shared");
        addMember(shared, owner);
        addMember(shared, otherUser);
        when(projectAccessService.memberProjectsByIds(Set.of(5L), USER_ID))
                .thenReturn(List.of(shared));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        taskService.create(EMAIL, new TaskRequest("Write report", START, END, List.of(5L)));

        verify(userEventService).publish(Set.of(2L), UserEventResponse.TASKS_CHANGED);
    }

    @Test
    void update_notifiesMembersOfBothOldAndNewProjects() {
        User thirdUser = new User();
        thirdUser.setId(3L);
        Project oldProject = project(5L, "Old");
        addMember(oldProject, otherUser);
        Project newProject = project(6L, "New");
        addMember(newProject, thirdUser);
        Task existing = task(1L, "Write report", START, null, oldProject);
        when(taskRepository.findById(1L)).thenReturn(Optional.of(existing));
        when(projectAccessService.memberProjectsByIds(Set.of(6L), USER_ID))
                .thenReturn(List.of(newProject));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        taskService.update(EMAIL, 1L, new TaskRequest("Write report", START, END, List.of(6L)));

        verify(userEventService).publish(Set.of(2L, 3L), UserEventResponse.TASKS_CHANGED);
    }

    @Test
    void delete_notifiesTheOtherProjectMembersOfTheChange() {
        Project shared = project(5L, "Shared");
        addMember(shared, otherUser);
        Task existing = task(1L, "Write report", START, END, shared);
        when(taskRepository.findById(1L)).thenReturn(Optional.of(existing));

        taskService.delete(EMAIL, 1L);

        verify(userEventService).publish(Set.of(2L), UserEventResponse.TASKS_CHANGED);
    }

    @Test
    void getOwn_returnsOnlyOwnTasks_ignoringSharedProjects() {
        Project shared = project(5L, "Shared");
        Task mine = task(1L, "Mine", START, END, shared);
        when(taskRepository.findByUserId(USER_ID)).thenReturn(List.of(mine));

        List<TaskResponse> responses = taskService.getOwn(EMAIL);

        assertThat(responses).containsExactly(
                new TaskResponse(1L, "Mine", START, END, List.of(5L), USER_ID)
        );
        verify(projectAccessService, never()).memberProjects(any());
        verify(taskRepository, never()).findDistinctByProjectsIdIn(anyCollection());
    }

    @Test
    void getAll_returnsOwnTasksAndTasksOfSharedProjects_withoutDuplicates() {
        Project shared = project(5L, "Shared");
        Task mine = task(1L, "Mine", START, END, shared);
        Task theirs = taskOf(otherUser, 2L, "Theirs", START, END, shared);
        when(taskRepository.findByUserId(USER_ID)).thenReturn(List.of(mine));
        when(projectAccessService.memberProjects(USER_ID)).thenReturn(List.of(shared));
        when(taskRepository.findDistinctByProjectsIdIn(Set.of(5L)))
                .thenReturn(List.of(mine, theirs));

        List<TaskResponse> responses = taskService.getAll(EMAIL);

        assertThat(responses).containsExactly(
                new TaskResponse(1L, "Mine", START, END, List.of(5L), USER_ID),
                new TaskResponse(2L, "Theirs", START, END, List.of(5L), 2L)
        );
    }

    @Test
    void getAll_returnsOnlyOwnTasks_whenUserHasNoProjects() {
        when(taskRepository.findByUserId(USER_ID))
                .thenReturn(List.of(task(1L, "Write report", START, END)));
        when(projectAccessService.memberProjects(USER_ID)).thenReturn(List.of());

        List<TaskResponse> responses = taskService.getAll(EMAIL);

        assertThat(responses).containsExactly(
                new TaskResponse(1L, "Write report", START, END, List.of(), USER_ID)
        );
        verify(taskRepository, never()).findDistinctByProjectsIdIn(anyCollection());
    }

    @Test
    void getById_returnsAnotherMembersTask_inASharedProject() {
        Project shared = project(5L, "Shared");
        Task theirs = taskOf(otherUser, 2L, "Theirs", START, END, shared);
        when(taskRepository.findById(2L)).thenReturn(Optional.of(theirs));
        when(projectAccessService.isMemberOfAny(Set.of(5L), USER_ID)).thenReturn(true);

        TaskResponse response = taskService.getById(EMAIL, 2L);

        assertThat(response.userId()).isEqualTo(2L);
    }

    @Test
    void getById_throws_whenTaskIsNotVisibleToUser() {
        Task theirs = taskOf(otherUser, 2L, "Theirs", START, END, project(5L, "Private"));
        when(taskRepository.findById(2L)).thenReturn(Optional.of(theirs));
        when(projectAccessService.isMemberOfAny(Set.of(5L), USER_ID)).thenReturn(false);

        assertThatThrownBy(() -> taskService.getById(EMAIL, 2L))
                .isInstanceOf(TaskNotFoundException.class);
    }

    @Test
    void update_replacesFieldsAndProjectAssociations() {
        Task existing = task(1L, "Write report", START, null, project(5L, "A"));
        when(taskRepository.findById(1L)).thenReturn(Optional.of(existing));
        when(projectAccessService.memberProjectsByIds(Set.of(6L), USER_ID))
                .thenReturn(List.of(project(6L, "B")));
        when(taskRepository.save(any(Task.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TaskResponse response =
                taskService.update(EMAIL, 1L, new TaskRequest("Write final report", START, END, List.of(6L)));

        assertThat(response).isEqualTo(
                new TaskResponse(1L, "Write final report", START, END, List.of(6L), USER_ID)
        );
    }

    @Test
    void update_throws403_whenTaskBelongsToAnotherMemberOfASharedProject() {
        Project shared = project(5L, "Shared");
        Task theirs = taskOf(otherUser, 2L, "Theirs", START, END, shared);
        when(taskRepository.findById(2L)).thenReturn(Optional.of(theirs));
        when(projectAccessService.isMemberOfAny(Set.of(5L), USER_ID)).thenReturn(true);

        assertThatThrownBy(() ->
                taskService.update(EMAIL, 2L, new TaskRequest("Hijacked", START, END, null)))
                .isInstanceOf(TaskAccessDeniedException.class)
                .hasMessage("You can only modify your own tasks");

        verify(taskRepository, never()).save(any(Task.class));
    }

    @Test
    void update_throws_whenEndTimeIsBeforeStartTime() {
        when(taskRepository.findById(1L))
                .thenReturn(Optional.of(task(1L, "Write report", START, null)));

        assertThatThrownBy(() ->
                taskService.update(EMAIL, 1L, new TaskRequest("Write report", END, START, null)))
                .isInstanceOf(InvalidTaskTimeException.class);

        verify(taskRepository, never()).save(any(Task.class));
    }

    @Test
    void delete_deletesOwnedTask() {
        Task existing = task(1L, "Write report", START, END);
        when(taskRepository.findById(1L)).thenReturn(Optional.of(existing));

        taskService.delete(EMAIL, 1L);

        verify(taskRepository).delete(existing);
    }

    @Test
    void delete_throws403_whenTaskBelongsToAnotherMemberOfASharedProject() {
        Project shared = project(5L, "Shared");
        Task theirs = taskOf(otherUser, 2L, "Theirs", START, END, shared);
        when(taskRepository.findById(2L)).thenReturn(Optional.of(theirs));
        when(projectAccessService.isMemberOfAny(Set.of(5L), USER_ID)).thenReturn(true);

        assertThatThrownBy(() -> taskService.delete(EMAIL, 2L))
                .isInstanceOf(TaskAccessDeniedException.class);

        verify(taskRepository, never()).delete(any(Task.class));
    }

    @Test
    void delete_throws404_whenTaskDoesNotExist() {
        when(taskRepository.findById(1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> taskService.delete(EMAIL, 1L))
                .isInstanceOf(TaskNotFoundException.class);

        verify(taskRepository, never()).delete(any(Task.class));
    }

    @Test
    void getTasksPage_returnsOwnTasksNewestFirst_withTotalTrackedTime() {
        Task older = task(1L, "Older", START, END); // 1h
        Task newer = taskOf(owner, 2L, "Newer",
                Instant.parse("2026-07-05T09:00:00Z"),
                Instant.parse("2026-07-05T10:30:00Z")); // 1h 30m
        when(taskRepository.findByUserId(USER_ID)).thenReturn(List.of(older, newer));

        PagedTasksResponse page =
                taskService.getTasksPage(EMAIL, "own", null, null, null, null, 0, 10);

        assertThat(page.content()).extracting(TaskResponse::id).containsExactly(2L, 1L);
        assertThat(page.totalElements()).isEqualTo(2);
        assertThat(page.totalPages()).isEqualTo(1);
        assertThat(page.first()).isTrue();
        assertThat(page.last()).isTrue();
        assertThat(page.totalTrackedTimeMs()).isEqualTo(9_000_000L);
    }

    @Test
    void getTasksPage_limitsToPageSizeAndReportsMetadata() {
        List<Task> tasks = new ArrayList<>();
        for (int i = 1; i <= 12; i++) {
            tasks.add(task((long) i, "T" + i, START.plusSeconds(i * 60L), END.plusSeconds(i * 60L)));
        }
        when(taskRepository.findByUserId(USER_ID)).thenReturn(tasks);

        PagedTasksResponse page1 =
                taskService.getTasksPage(EMAIL, "own", null, null, null, null, 0, 10);
        assertThat(page1.content()).hasSize(10);
        assertThat(page1.totalElements()).isEqualTo(12);
        assertThat(page1.totalPages()).isEqualTo(2);
        assertThat(page1.first()).isTrue();
        assertThat(page1.last()).isFalse();

        PagedTasksResponse page2 =
                taskService.getTasksPage(EMAIL, "own", null, null, null, null, 1, 10);
        assertThat(page2.content()).hasSize(2);
        assertThat(page2.first()).isFalse();
        assertThat(page2.last()).isTrue();
    }

    @Test
    void getTasksPage_filtersProjectSubtreeByDateRange_andReportsMemberTotals() {
        Project parent = project(5L, "Parent");
        when(projectAccessService.visibleSubtreeIds(5L, USER_ID))
                .thenReturn(new LinkedHashSet<>(Set.of(5L, 6L)));
        Task mine = task(1L, "Mine July",
                Instant.parse("2026-07-10T09:00:00Z"),
                Instant.parse("2026-07-10T10:00:00Z"), parent); // 1h
        Task theirs = taskOf(otherUser, 2L, "Theirs July",
                Instant.parse("2026-07-11T09:00:00Z"),
                Instant.parse("2026-07-11T11:00:00Z"), parent); // 2h
        Task old = task(3L, "Mine June",
                Instant.parse("2026-06-10T09:00:00Z"),
                Instant.parse("2026-06-10T10:00:00Z"), parent);
        when(taskRepository.findDistinctByProjectsIdIn(Set.of(5L, 6L)))
                .thenReturn(List.of(mine, theirs, old));

        PagedTasksResponse page = taskService.getTasksPage(
                EMAIL, null, 5L,
                Instant.parse("2026-07-01T00:00:00Z"),
                Instant.parse("2026-08-01T00:00:00Z"),
                null, 0, 10);

        assertThat(page.content()).extracting(TaskResponse::id).containsExactly(2L, 1L);
        assertThat(page.totalElements()).isEqualTo(2);
        assertThat(page.memberTotals()).containsExactlyInAnyOrder(
                new MemberTimeResponse(USER_ID, 3_600_000L),
                new MemberTimeResponse(2L, 7_200_000L));
    }

    @Test
    void getTasksPage_filtersByUser() {
        Project parent = project(5L, "Parent");
        when(projectAccessService.visibleSubtreeIds(5L, USER_ID))
                .thenReturn(new LinkedHashSet<>(Set.of(5L)));
        Task mine = task(1L, "Mine", START, END, parent);
        Task theirs = taskOf(otherUser, 2L, "Theirs", START, END, parent);
        when(taskRepository.findDistinctByProjectsIdIn(Set.of(5L)))
                .thenReturn(List.of(mine, theirs));

        PagedTasksResponse page =
                taskService.getTasksPage(EMAIL, null, 5L, null, null, 2L, 0, 10);

        assertThat(page.content()).extracting(TaskResponse::id).containsExactly(2L);
        assertThat(page.totalElements()).isEqualTo(1);
    }

    @Test
    void getRunningTask_returnsTheRunningTask() {
        when(taskRepository.findFirstByUserIdAndEndTimeIsNull(USER_ID))
                .thenReturn(Optional.of(task(1L, "Focus", START, null)));

        TaskResponse response = taskService.getRunningTask(EMAIL);

        assertThat(response.id()).isEqualTo(1L);
        assertThat(response.endTime()).isNull();
    }

    @Test
    void getRunningTask_returnsNull_whenNothingRunning() {
        when(taskRepository.findFirstByUserIdAndEndTimeIsNull(USER_ID))
                .thenReturn(Optional.empty());

        assertThat(taskService.getRunningTask(EMAIL)).isNull();
    }
}
