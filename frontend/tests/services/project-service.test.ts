import {
  createProject,
  deleteProject,
  getProjects,
  shareProject,
  updateProject,
} from "@/services/project-service";

const mockedFetch = jest.fn();
global.fetch = mockedFetch;

function jsonResponse(data: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  };
}

describe("project-service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("getProjects returns the project list on success", async () => {
    const projects = [{ id: 1, name: "University", parentProjectId: null }];
    mockedFetch.mockResolvedValue(jsonResponse(projects));

    const result = await getProjects();

    expect(result).toEqual({ ok: true, data: projects });
    expect(mockedFetch).toHaveBeenCalledWith(
      "/api/projects",
      expect.objectContaining({ method: "GET" })
    );
  });

  it("createProject sends the request as JSON", async () => {
    const created = { id: 2, name: "SE2", parentProjectId: 1 };
    mockedFetch.mockResolvedValue(jsonResponse(created, 201));

    const result = await createProject({ name: "SE2", parentProjectId: 1 });

    expect(result).toEqual({ ok: true, data: created });
    expect(mockedFetch).toHaveBeenCalledWith("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "SE2", parentProjectId: 1 }),
    });
  });

  it("updateProject targets the project id", async () => {
    const updated = { id: 2, name: "SE2 Lecture", parentProjectId: null };
    mockedFetch.mockResolvedValue(jsonResponse(updated));

    const result = await updateProject(2, {
      name: "SE2 Lecture",
      parentProjectId: null,
    });

    expect(result).toEqual({ ok: true, data: updated });
    expect(mockedFetch.mock.calls[0][0]).toBe("/api/projects/2");
  });

  it("deleteProject handles a 204 response without a body", async () => {
    mockedFetch.mockResolvedValue({
      ok: true,
      status: 204,
      json: async () => {
        throw new Error("no body");
      },
    });

    const result = await deleteProject(2);

    expect(result).toEqual({ ok: true, data: null });
    expect(mockedFetch.mock.calls[0][1]).toEqual(
      expect.objectContaining({ method: "DELETE" })
    );
  });

  it("shareProject posts the email to the share endpoint", async () => {
    const shared = {
      id: 2,
      name: "SE2",
      parentProjectId: null,
      members: [
        {
          userId: 1,
          firstName: "John",
          lastName: "Doe",
          email: "john@example.com",
          role: "OWNER",
        },
        {
          userId: 2,
          firstName: "Jane",
          lastName: "Roe",
          email: "jane@example.com",
          role: "MEMBER",
        },
      ],
    };
    mockedFetch.mockResolvedValue(jsonResponse(shared));

    const result = await shareProject(2, "jane@example.com");

    expect(result).toEqual({ ok: true, data: shared });
    expect(mockedFetch).toHaveBeenCalledWith("/api/projects/2/share", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "jane@example.com" }),
    });
  });

  it("shareProject returns the backend error when the user is unknown", async () => {
    mockedFetch.mockResolvedValue(
      jsonResponse({ errors: { email: "User not found" } }, 404)
    );

    const result = await shareProject(2, "ghost@example.com");

    expect(result).toEqual({
      ok: false,
      errors: { email: "User not found" },
    });
  });

  it("returns the backend field errors on failure", async () => {
    mockedFetch.mockResolvedValue(
      jsonResponse({ errors: { name: "Project name is required" } }, 400)
    );

    const result = await createProject({ name: "", parentProjectId: null });

    expect(result).toEqual({
      ok: false,
      errors: { name: "Project name is required" },
    });
  });

  it("returns a form error when the network request fails", async () => {
    mockedFetch.mockRejectedValue(new Error("offline"));

    const result = await getProjects();

    expect(result).toEqual({
      ok: false,
      errors: { form: "Unable to reach the server. Please try again." },
    });
  });
});
