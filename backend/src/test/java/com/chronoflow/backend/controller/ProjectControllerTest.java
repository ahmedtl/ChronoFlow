package com.chronoflow.backend.controller;

import com.chronoflow.backend.dto.ProjectMemberResponse;
import com.chronoflow.backend.dto.ProjectRequest;
import com.chronoflow.backend.dto.ProjectResponse;
import com.chronoflow.backend.dto.ProjectStatsResponse;
import com.chronoflow.backend.dto.ShareProjectRequest;
import com.chronoflow.backend.exception.InvalidParentProjectException;
import com.chronoflow.backend.exception.ProjectAccessDeniedException;
import com.chronoflow.backend.exception.ProjectNotFoundException;
import com.chronoflow.backend.exception.UserAlreadyInProjectException;
import com.chronoflow.backend.exception.UserNotFoundException;
import com.chronoflow.backend.model.ProjectRole;
import com.chronoflow.backend.repository.UserRepository;
import com.chronoflow.backend.service.JwtService;
import com.chronoflow.backend.service.ProjectService;
import tools.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.security.Principal;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ProjectController.class)
@AutoConfigureMockMvc(addFilters = false)
class ProjectControllerTest {

    private static final Principal PRINCIPAL =
            new UsernamePasswordAuthenticationToken("john@example.com", null);
    private static final ProjectMemberResponse OWNER_MEMBER =
            new ProjectMemberResponse(1L, "John", "Doe", "john@example.com", ProjectRole.OWNER);

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private ProjectService projectService;

    @MockitoBean
    private JwtService jwtService;

    @MockitoBean
    private UserRepository userRepository;

    @Test
    void create_returns201WithProject() throws Exception {
        when(projectService.create(eq("john@example.com"), any(ProjectRequest.class)))
                .thenReturn(new ProjectResponse(1L, "University", null, List.of(OWNER_MEMBER)));

        mockMvc.perform(post("/api/projects")
                        .principal(PRINCIPAL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ProjectRequest("University", null))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.name").value("University"))
                .andExpect(jsonPath("$.parentProjectId").isEmpty())
                .andExpect(jsonPath("$.members[0].role").value("OWNER"));
    }

    @Test
    void create_returns400_whenNameIsBlank() throws Exception {
        mockMvc.perform(post("/api/projects")
                        .principal(PRINCIPAL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ProjectRequest("  ", null))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.name").value("Project name is required"));
    }

    @Test
    void create_returns400_whenParentIsInvalid() throws Exception {
        when(projectService.create(eq("john@example.com"), any(ProjectRequest.class)))
                .thenThrow(new InvalidParentProjectException("Parent project not found"));

        mockMvc.perform(post("/api/projects")
                        .principal(PRINCIPAL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ProjectRequest("SE2", 99L))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.parentProjectId").value("Parent project not found"));
    }

    @Test
    void getAll_returns200WithProjects() throws Exception {
        when(projectService.getAll("john@example.com"))
                .thenReturn(List.of(
                        new ProjectResponse(1L, "University", null, List.of(OWNER_MEMBER)),
                        new ProjectResponse(2L, "SE2", 1L, List.of(OWNER_MEMBER))
                ));

        mockMvc.perform(get("/api/projects").principal(PRINCIPAL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[1].parentProjectId").value(1));
    }

    @Test
    void getStats_returns200WithAggregatedStats() throws Exception {
        when(projectService.getStats("john@example.com", 1L))
                .thenReturn(new ProjectStatsResponse(3_600_000L, 2));

        mockMvc.perform(get("/api/projects/1/stats").principal(PRINCIPAL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalTrackedTimeMs").value(3600000))
                .andExpect(jsonPath("$.taskCount").value(2));
    }

    @Test
    void getById_returns404_whenProjectNotFound() throws Exception {
        when(projectService.getById("john@example.com", 1L))
                .thenThrow(new ProjectNotFoundException("Project not found"));

        mockMvc.perform(get("/api/projects/1").principal(PRINCIPAL))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errors.project").value("Project not found"));
    }

    @Test
    void getById_returns403_whenUserIsNotAMember() throws Exception {
        when(projectService.getById("john@example.com", 1L))
                .thenThrow(new ProjectAccessDeniedException("You do not have access to this project"));

        mockMvc.perform(get("/api/projects/1").principal(PRINCIPAL))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.project").value("You do not have access to this project"));
    }

    @Test
    void update_returns200WithUpdatedProject() throws Exception {
        when(projectService.update(eq("john@example.com"), eq(2L), any(ProjectRequest.class)))
                .thenReturn(new ProjectResponse(2L, "SE2 Lecture", 1L, List.of(OWNER_MEMBER)));

        mockMvc.perform(put("/api/projects/2")
                        .principal(PRINCIPAL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ProjectRequest("SE2 Lecture", 1L))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("SE2 Lecture"))
                .andExpect(jsonPath("$.parentProjectId").value(1));
    }

    @Test
    void update_returns403_whenUserIsNotOwner() throws Exception {
        when(projectService.update(eq("john@example.com"), eq(2L), any(ProjectRequest.class)))
                .thenThrow(new ProjectAccessDeniedException("Only the project owner can perform this action"));

        mockMvc.perform(put("/api/projects/2")
                        .principal(PRINCIPAL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ProjectRequest("SE2 Lecture", null))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.project").value("Only the project owner can perform this action"));
    }

    @Test
    void delete_returns204() throws Exception {
        mockMvc.perform(delete("/api/projects/1").principal(PRINCIPAL))
                .andExpect(status().isNoContent());

        verify(projectService).delete("john@example.com", 1L);
    }

    @Test
    void delete_returns404_whenProjectNotFound() throws Exception {
        doThrow(new ProjectNotFoundException("Project not found"))
                .when(projectService).delete("john@example.com", 1L);

        mockMvc.perform(delete("/api/projects/1").principal(PRINCIPAL))
                .andExpect(status().isNotFound());
    }

    @Test
    void delete_returns403_whenUserIsNotOwner() throws Exception {
        doThrow(new ProjectAccessDeniedException("Only the project owner can perform this action"))
                .when(projectService).delete("john@example.com", 1L);

        mockMvc.perform(delete("/api/projects/1").principal(PRINCIPAL))
                .andExpect(status().isForbidden());
    }

    @Test
    void share_returns200WithUpdatedMembers() throws Exception {
        when(projectService.share(eq("john@example.com"), eq(1L), any(ShareProjectRequest.class)))
                .thenReturn(new ProjectResponse(1L, "University", null, List.of(
                        OWNER_MEMBER,
                        new ProjectMemberResponse(2L, "Jane", "Roe", "jane@example.com", ProjectRole.MEMBER)
                )));

        mockMvc.perform(post("/api/projects/1/share")
                        .principal(PRINCIPAL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ShareProjectRequest("jane@example.com"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.members.length()").value(2))
                .andExpect(jsonPath("$.members[1].email").value("jane@example.com"))
                .andExpect(jsonPath("$.members[1].role").value("MEMBER"));
    }

    @Test
    void share_returns400_whenEmailIsBlank() throws Exception {
        mockMvc.perform(post("/api/projects/1/share")
                        .principal(PRINCIPAL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ShareProjectRequest("  "))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.email").value("Email is required"));
    }

    @Test
    void share_returns403_whenUserIsNotOwner() throws Exception {
        when(projectService.share(eq("john@example.com"), eq(1L), any(ShareProjectRequest.class)))
                .thenThrow(new ProjectAccessDeniedException("Only the project owner can perform this action"));

        mockMvc.perform(post("/api/projects/1/share")
                        .principal(PRINCIPAL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ShareProjectRequest("jane@example.com"))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.project").value("Only the project owner can perform this action"));
    }

    @Test
    void share_returns404_whenEmailDoesNotExist() throws Exception {
        when(projectService.share(eq("john@example.com"), eq(1L), any(ShareProjectRequest.class)))
                .thenThrow(new UserNotFoundException("User not found"));

        mockMvc.perform(post("/api/projects/1/share")
                        .principal(PRINCIPAL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ShareProjectRequest("ghost@example.com"))))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errors.email").value("User not found"));
    }

    @Test
    void share_returns409_whenUserAlreadyBelongsToProject() throws Exception {
        when(projectService.share(eq("john@example.com"), eq(1L), any(ShareProjectRequest.class)))
                .thenThrow(new UserAlreadyInProjectException("User already exists in project"));

        mockMvc.perform(post("/api/projects/1/share")
                        .principal(PRINCIPAL)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ShareProjectRequest("jane@example.com"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errors.email").value("User already exists in project"));
    }
}
