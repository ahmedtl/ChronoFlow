package com.chronoflow.backend.repository;

import com.chronoflow.backend.model.Project;
import com.chronoflow.backend.model.ProjectRole;
import com.chronoflow.backend.model.ProjectUser;
import com.chronoflow.backend.model.User;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
class ProjectUserRepositoryTest {

    @Autowired
    private ProjectUserRepository projectUserRepository;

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

    private Project project(String name, User owner, User... members) {
        Project project = new Project();
        project.setName(name);
        project.getMembers().add(membership(project, owner, ProjectRole.OWNER));
        for (User member : members) {
            project.getMembers().add(membership(project, member, ProjectRole.MEMBER));
        }
        return projectRepository.save(project);
    }

    private ProjectUser membership(Project project, User user, ProjectRole role) {
        ProjectUser projectUser = new ProjectUser();
        projectUser.setProject(project);
        projectUser.setUser(user);
        projectUser.setRole(role);
        return projectUser;
    }

    @Test
    void findProjectsByUserId_returnsOwnedAndSharedProjects() {
        User owner = user("john@example.com");
        User member = user("jane@example.com");
        Project owned = project("Owned", owner);
        Project shared = project("Shared", member, owner);
        project("Foreign", member);

        List<Project> result = projectUserRepository.findProjectsByUserId(owner.getId());

        assertThat(result).extracting(Project::getId)
                .containsExactlyInAnyOrder(owned.getId(), shared.getId());
    }

    @Test
    void findProjectsByUserIdAndRole_returnsOnlyOwnedProjects() {
        User owner = user("john@example.com");
        User member = user("jane@example.com");
        Project owned = project("Owned", owner);
        project("Shared", member, owner);

        List<Project> result =
                projectUserRepository.findProjectsByUserIdAndRole(owner.getId(), ProjectRole.OWNER);

        assertThat(result).extracting(Project::getId).containsExactly(owned.getId());
    }

    @Test
    void findProjectsByIdInAndUserId_filtersOutProjectsTheUserDoesNotBelongTo() {
        User owner = user("john@example.com");
        User member = user("jane@example.com");
        Project owned = project("Owned", owner);
        Project foreign = project("Foreign", member);

        List<Project> result = projectUserRepository.findProjectsByIdInAndUserId(
                List.of(owned.getId(), foreign.getId()), owner.getId());

        assertThat(result).extracting(Project::getId).containsExactly(owned.getId());
    }

    @Test
    void existsByProjectIdInAndUserId_matchesMembershipInAnyOfTheProjects() {
        User owner = user("john@example.com");
        User member = user("jane@example.com");
        Project shared = project("Shared", owner, member);
        Project foreign = project("Foreign", owner);

        assertThat(projectUserRepository.existsByProjectIdInAndUserId(
                List.of(shared.getId()), member.getId())).isTrue();
        assertThat(projectUserRepository.existsByProjectIdInAndUserId(
                List.of(foreign.getId()), member.getId())).isFalse();
    }

    @Test
    void deletingAProject_removesItsMemberships() {
        User owner = user("john@example.com");
        Project owned = project("Owned", owner);

        projectRepository.delete(owned);

        assertThat(projectUserRepository.findProjectsByUserId(owner.getId())).isEmpty();
    }
}
