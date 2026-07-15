package com.chronoflow.backend.repository;

import com.chronoflow.backend.model.Project;
import com.chronoflow.backend.model.ProjectRole;
import com.chronoflow.backend.model.ProjectUser;
import com.chronoflow.backend.model.Task;
import com.chronoflow.backend.model.User;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;

import java.time.Instant;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
class TaskRepositoryTest {

    @Autowired
    private TaskRepository taskRepository;

    @Autowired
    private ProjectRepository projectRepository;

    @Autowired
    private UserRepository userRepository;

    private User user(String email) {
        User user = new User();
        user.setEmail(email);
        user.setFirstName("John");
        user.setLastName("Doe");
        user.setPassword("hashed");
        return userRepository.save(user);
    }

    private Project project(String name, User owner) {
        Project project = new Project();
        project.setName(name);
        ProjectUser membership = new ProjectUser();
        membership.setProject(project);
        membership.setUser(owner);
        membership.setRole(ProjectRole.OWNER);
        project.getMembers().add(membership);
        return projectRepository.save(project);
    }

    private Task task(String name, User owner, Project... projects) {
        Task task = new Task();
        task.setName(name);
        task.setStartTime(Instant.parse("2026-07-04T09:00:00Z"));
        task.setEndTime(Instant.parse("2026-07-04T10:00:00Z"));
        task.setUser(owner);
        task.getProjects().addAll(Set.of(projects));
        return taskRepository.save(task);
    }

    private Task runningTask(String name, User owner) {
        Task task = new Task();
        task.setName(name);
        task.setStartTime(Instant.parse("2026-07-04T09:00:00Z"));
        task.setEndTime(null);
        task.setUser(owner);
        return taskRepository.save(task);
    }

    @Test
    void findDistinct_returnsTaskOnlyOnce_whenAssociatedWithSeveralMatchingProjects() {
        User owner = user("john@example.com");
        Project a = project("A", owner);
        Project b = project("B", owner);
        task("Task X", owner, a, b);

        List<Task> result = taskRepository.findDistinctByProjectsIdIn(
                List.of(a.getId(), b.getId()));

        assertThat(result).hasSize(1);
        assertThat(result.getFirst().getName()).isEqualTo("Task X");
    }

    @Test
    void findDistinct_returnsTasksOfAllUsersInTheGivenProjects() {
        User owner = user("john@example.com");
        User other = user("jane@example.com");
        Project shared = project("Shared", owner);
        Project unrelated = project("Unrelated", owner);
        task("Mine in shared", owner, shared);
        task("Theirs in shared", other, shared);
        task("Mine elsewhere", owner, unrelated);

        List<Task> result = taskRepository.findDistinctByProjectsIdIn(List.of(shared.getId()));

        assertThat(result).extracting(Task::getName)
                .containsExactlyInAnyOrder("Mine in shared", "Theirs in shared");
    }

    @Test
    void findFirstByUserIdAndEndTimeIsNull_returnsOnlyTheUsersRunningTask() {
        User owner = user("john@example.com");
        User other = user("jane@example.com");
        task("Finished", owner);
        runningTask("Their running", other);
        Task mineRunning = runningTask("My running", owner);

        assertThat(taskRepository.findFirstByUserIdAndEndTimeIsNull(owner.getId()))
                .isPresent()
                .get()
                .extracting(Task::getId)
                .isEqualTo(mineRunning.getId());
    }

    @Test
    void findFirstByUserIdAndEndTimeIsNull_returnsEmpty_whenNoRunningTask() {
        User owner = user("john@example.com");
        task("Finished", owner);

        assertThat(taskRepository.findFirstByUserIdAndEndTimeIsNull(owner.getId())).isEmpty();
    }
}
