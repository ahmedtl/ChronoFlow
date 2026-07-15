package com.chronoflow.backend.repository;

import com.chronoflow.backend.model.Project;
import com.chronoflow.backend.model.ProjectRole;
import com.chronoflow.backend.model.ProjectUser;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ProjectUserRepository extends JpaRepository<ProjectUser, Long> {

    Optional<ProjectUser> findByProjectIdAndUserId(Long projectId, Long userId);

    boolean existsByProjectIdAndUserId(Long projectId, Long userId);

    boolean existsByProjectIdInAndUserId(Collection<Long> projectIds, Long userId);

    @Query("select pu.project from ProjectUser pu where pu.user.id = :userId")
    List<Project> findProjectsByUserId(@Param("userId") Long userId);

    @Query("select pu.project from ProjectUser pu where pu.user.id = :userId and pu.role = :role")
    List<Project> findProjectsByUserIdAndRole(@Param("userId") Long userId, @Param("role") ProjectRole role);

    @Query("select pu.project from ProjectUser pu where pu.project.id in :projectIds and pu.user.id = :userId")
    List<Project> findProjectsByIdInAndUserId(
            @Param("projectIds") Collection<Long> projectIds,
            @Param("userId") Long userId
    );
}
