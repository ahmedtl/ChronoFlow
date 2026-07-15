package com.chronoflow.backend.service;

import com.chronoflow.backend.exception.ProjectAccessDeniedException;
import com.chronoflow.backend.exception.ProjectNotFoundException;
import com.chronoflow.backend.model.Project;
import com.chronoflow.backend.model.ProjectRole;
import com.chronoflow.backend.model.ProjectUser;
import com.chronoflow.backend.repository.ProjectRepository;
import com.chronoflow.backend.repository.ProjectUserRepository;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * Central place for project role and membership checks. All permission
 * decisions (who may view, change, or share a project) go through here.
 */
@Service
public class ProjectAccessService {

    private final ProjectRepository projectRepository;
    private final ProjectUserRepository projectUserRepository;

    public ProjectAccessService(
            ProjectRepository projectRepository,
            ProjectUserRepository projectUserRepository
    ) {
        this.projectRepository = projectRepository;
        this.projectUserRepository = projectUserRepository;
    }

    /** Returns the project if the user is OWNER or MEMBER; 403 otherwise. */
    public Project requireMember(Long projectId, Long userId) {
        Project project = getProject(projectId);
        membership(projectId, userId);
        return project;
    }

    /** Returns the project if the user is its OWNER; 403 otherwise. */
    public Project requireOwner(Long projectId, Long userId) {
        Project project = getProject(projectId);
        if (membership(projectId, userId).getRole() != ProjectRole.OWNER) {
            throw new ProjectAccessDeniedException("Only the project owner can perform this action");
        }
        return project;
    }

    public boolean isMember(Long projectId, Long userId) {
        return projectUserRepository.existsByProjectIdAndUserId(projectId, userId);
    }

    public boolean isMemberOfAny(Collection<Long> projectIds, Long userId) {
        return !projectIds.isEmpty()
                && projectUserRepository.existsByProjectIdInAndUserId(projectIds, userId);
    }

    /** All projects the user belongs to, as OWNER or MEMBER. */
    public List<Project> memberProjects(Long userId) {
        return projectUserRepository.findProjectsByUserId(userId);
    }

    /** All projects the user owns. */
    public List<Project> ownedProjects(Long userId) {
        return projectUserRepository.findProjectsByUserIdAndRole(userId, ProjectRole.OWNER);
    }

    /** Of the given ids, the projects the user belongs to. */
    public List<Project> memberProjectsByIds(Collection<Long> projectIds, Long userId) {
        return projectUserRepository.findProjectsByIdInAndUserId(projectIds, userId);
    }

    /**
     * The ids of a project and all of its descendant subprojects that are
     * visible to the user. Requires the user to be a member of the project.
     */
    public Set<Long> visibleSubtreeIds(Long projectId, Long userId) {
        requireMember(projectId, userId);
        List<Project> userProjects = memberProjects(userId);

        List<Long> subtree = new ArrayList<>(List.of(projectId));
        for (int i = 0; i < subtree.size(); i++) {
            Long parentId = subtree.get(i);
            userProjects.stream()
                    .filter(p -> parentId.equals(p.getParentProjectId()))
                    .map(Project::getId)
                    .filter(id -> !subtree.contains(id))
                    .forEach(subtree::add);
        }
        return new LinkedHashSet<>(subtree);
    }

    private Project getProject(Long projectId) {
        return projectRepository.findById(projectId)
                .orElseThrow(() -> new ProjectNotFoundException("Project not found"));
    }

    private ProjectUser membership(Long projectId, Long userId) {
        return projectUserRepository.findByProjectIdAndUserId(projectId, userId)
                .orElseThrow(() -> new ProjectAccessDeniedException("You do not have access to this project"));
    }
}
