package com.chronoflow.backend.service;

import com.chronoflow.backend.exception.ProjectAccessDeniedException;
import com.chronoflow.backend.exception.ProjectNotFoundException;
import com.chronoflow.backend.model.Project;
import com.chronoflow.backend.model.ProjectRole;
import com.chronoflow.backend.model.ProjectUser;
import com.chronoflow.backend.repository.ProjectRepository;
import com.chronoflow.backend.repository.ProjectUserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProjectAccessServiceTest {

    private static final Long PROJECT_ID = 1L;
    private static final Long USER_ID = 7L;

    @Mock
    private ProjectRepository projectRepository;

    @Mock
    private ProjectUserRepository projectUserRepository;

    @InjectMocks
    private ProjectAccessService projectAccessService;

    private Project project;

    @BeforeEach
    void createProject() {
        project = new Project();
        project.setId(PROJECT_ID);
        project.setName("University");
    }

    private ProjectUser membership(ProjectRole role) {
        ProjectUser projectUser = new ProjectUser();
        projectUser.setProject(project);
        projectUser.setRole(role);
        return projectUser;
    }

    @Test
    void requireMember_returnsProject_forOwnerAndMember() {
        when(projectRepository.findById(PROJECT_ID)).thenReturn(Optional.of(project));
        when(projectUserRepository.findByProjectIdAndUserId(PROJECT_ID, USER_ID))
                .thenReturn(Optional.of(membership(ProjectRole.MEMBER)));

        assertThat(projectAccessService.requireMember(PROJECT_ID, USER_ID)).isEqualTo(project);
    }

    @Test
    void requireMember_throws403_whenUserIsNotAMember() {
        when(projectRepository.findById(PROJECT_ID)).thenReturn(Optional.of(project));
        when(projectUserRepository.findByProjectIdAndUserId(PROJECT_ID, USER_ID))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> projectAccessService.requireMember(PROJECT_ID, USER_ID))
                .isInstanceOf(ProjectAccessDeniedException.class);
    }

    @Test
    void requireMember_throws404_whenProjectDoesNotExist() {
        when(projectRepository.findById(PROJECT_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> projectAccessService.requireMember(PROJECT_ID, USER_ID))
                .isInstanceOf(ProjectNotFoundException.class);
    }

    @Test
    void requireOwner_returnsProject_whenUserIsOwner() {
        when(projectRepository.findById(PROJECT_ID)).thenReturn(Optional.of(project));
        when(projectUserRepository.findByProjectIdAndUserId(PROJECT_ID, USER_ID))
                .thenReturn(Optional.of(membership(ProjectRole.OWNER)));

        assertThat(projectAccessService.requireOwner(PROJECT_ID, USER_ID)).isEqualTo(project);
    }

    @Test
    void requireOwner_throws403_whenUserIsOnlyAMember() {
        when(projectRepository.findById(PROJECT_ID)).thenReturn(Optional.of(project));
        when(projectUserRepository.findByProjectIdAndUserId(PROJECT_ID, USER_ID))
                .thenReturn(Optional.of(membership(ProjectRole.MEMBER)));

        assertThatThrownBy(() -> projectAccessService.requireOwner(PROJECT_ID, USER_ID))
                .isInstanceOf(ProjectAccessDeniedException.class)
                .hasMessage("Only the project owner can perform this action");
    }

    @Test
    void requireOwner_throws403_whenUserIsNotAMember() {
        when(projectRepository.findById(PROJECT_ID)).thenReturn(Optional.of(project));
        when(projectUserRepository.findByProjectIdAndUserId(PROJECT_ID, USER_ID))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> projectAccessService.requireOwner(PROJECT_ID, USER_ID))
                .isInstanceOf(ProjectAccessDeniedException.class);
    }

    @Test
    void isMemberOfAny_isFalseForAnEmptyCollection_withoutQueryingTheDatabase() {
        assertThat(projectAccessService.isMemberOfAny(Set.of(), USER_ID)).isFalse();
    }

    @Test
    void isMemberOfAny_delegatesToRepository() {
        when(projectUserRepository.existsByProjectIdInAndUserId(Set.of(PROJECT_ID), USER_ID))
                .thenReturn(true);

        assertThat(projectAccessService.isMemberOfAny(Set.of(PROJECT_ID), USER_ID)).isTrue();
    }
}
