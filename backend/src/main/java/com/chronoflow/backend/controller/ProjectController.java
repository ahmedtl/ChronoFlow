package com.chronoflow.backend.controller;

import com.chronoflow.backend.dto.ProjectRequest;
import com.chronoflow.backend.dto.ProjectResponse;
import com.chronoflow.backend.dto.ProjectStatsResponse;
import com.chronoflow.backend.dto.ShareProjectRequest;
import com.chronoflow.backend.service.ProjectService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/projects")
public class ProjectController {

    private final ProjectService projectService;

    public ProjectController(ProjectService projectService) {
        this.projectService = projectService;
    }

    @PostMapping
    public ResponseEntity<ProjectResponse> create(
            Principal principal,
            @Valid @RequestBody ProjectRequest request
    ) {
        ProjectResponse response = projectService.create(principal.getName(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    public ResponseEntity<List<ProjectResponse>> getAll(Principal principal) {
        return ResponseEntity.ok(projectService.getAll(principal.getName()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ProjectResponse> getById(Principal principal, @PathVariable Long id) {
        return ResponseEntity.ok(projectService.getById(principal.getName(), id));
    }

    @GetMapping("/{id}/stats")
    public ResponseEntity<ProjectStatsResponse> getStats(Principal principal, @PathVariable Long id) {
        return ResponseEntity.ok(projectService.getStats(principal.getName(), id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ProjectResponse> update(
            Principal principal,
            @PathVariable Long id,
            @Valid @RequestBody ProjectRequest request
    ) {
        return ResponseEntity.ok(projectService.update(principal.getName(), id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(Principal principal, @PathVariable Long id) {
        projectService.delete(principal.getName(), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/share")
    public ResponseEntity<ProjectResponse> share(
            Principal principal,
            @PathVariable Long id,
            @Valid @RequestBody ShareProjectRequest request
    ) {
        return ResponseEntity.ok(projectService.share(principal.getName(), id, request));
    }
}
