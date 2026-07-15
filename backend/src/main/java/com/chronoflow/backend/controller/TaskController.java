package com.chronoflow.backend.controller;

import com.chronoflow.backend.dto.PagedTasksResponse;
import com.chronoflow.backend.dto.TaskRequest;
import com.chronoflow.backend.dto.TaskResponse;
import com.chronoflow.backend.service.TaskService;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.security.Principal;
import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/tasks")
public class TaskController {

    private final TaskService taskService;

    public TaskController(TaskService taskService) {
        this.taskService = taskService;
    }

    @PostMapping
    public ResponseEntity<TaskResponse> create(
            Principal principal,
            @Valid @RequestBody TaskRequest request
    ) {
        TaskResponse response = taskService.create(principal.getName(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    public ResponseEntity<List<TaskResponse>> getAll(
            Principal principal,
            @RequestParam(required = false) String scope
    ) {
        List<TaskResponse> tasks = "own".equals(scope)
                ? taskService.getOwn(principal.getName())
                : taskService.getAll(principal.getName());
        return ResponseEntity.ok(tasks);
    }

    @GetMapping("/page")
    public ResponseEntity<PagedTasksResponse> getPage(
            Principal principal,
            @RequestParam(required = false) String scope,
            @RequestParam(required = false) Long projectId,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to,
            @RequestParam(required = false) Long userId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "6") int size
    ) {
        return ResponseEntity.ok(taskService.getTasksPage(
                principal.getName(), scope, projectId, from, to, userId, page, size));
    }

    @GetMapping("/running")
    public ResponseEntity<TaskResponse> getRunning(Principal principal) {
        TaskResponse running = taskService.getRunningTask(principal.getName());
        return running == null ? ResponseEntity.noContent().build() : ResponseEntity.ok(running);
    }

    @GetMapping("/{id}")
    public ResponseEntity<TaskResponse> getById(Principal principal, @PathVariable Long id) {
        return ResponseEntity.ok(taskService.getById(principal.getName(), id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<TaskResponse> update(
            Principal principal,
            @PathVariable Long id,
            @Valid @RequestBody TaskRequest request
    ) {
        return ResponseEntity.ok(taskService.update(principal.getName(), id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(Principal principal, @PathVariable Long id) {
        taskService.delete(principal.getName(), id);
        return ResponseEntity.noContent().build();
    }
}
