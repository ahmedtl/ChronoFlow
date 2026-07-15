import {
  createTask,
  deleteTask,
  getRunningTask,
  getTaskPage,
  getTasks,
  updateTask,
} from "@/services/task-service";

const mockedFetch = jest.fn();
global.fetch = mockedFetch;

function jsonResponse(data: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  };
}

const taskRequest = {
  name: "Write report",
  startTime: "2026-07-04T09:00:00.000Z",
  endTime: null,
  projectIds: [5],
};

describe("task-service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("getTasks returns the task list on success", async () => {
    const tasks = [{ id: 1, ...taskRequest }];
    mockedFetch.mockResolvedValue(jsonResponse(tasks));

    const result = await getTasks();

    expect(result).toEqual({ ok: true, data: tasks });
    expect(mockedFetch).toHaveBeenCalledWith(
      "/api/tasks",
      expect.objectContaining({ method: "GET" })
    );
  });

  it("getTasks requests only own tasks when the own scope is given", async () => {
    mockedFetch.mockResolvedValue(jsonResponse([]));

    await getTasks("own");

    expect(mockedFetch.mock.calls[0][0]).toBe("/api/tasks?scope=own");
  });

  it("createTask sends the request as JSON", async () => {
    const created = { id: 2, ...taskRequest };
    mockedFetch.mockResolvedValue(jsonResponse(created, 201));

    const result = await createTask(taskRequest);

    expect(result).toEqual({ ok: true, data: created });
    expect(mockedFetch).toHaveBeenCalledWith("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(taskRequest),
    });
  });

  it("updateTask targets the task id", async () => {
    const updated = { id: 2, ...taskRequest, endTime: "2026-07-04T10:00:00.000Z" };
    mockedFetch.mockResolvedValue(jsonResponse(updated));

    const result = await updateTask(2, {
      ...taskRequest,
      endTime: "2026-07-04T10:00:00.000Z",
    });

    expect(result).toEqual({ ok: true, data: updated });
    expect(mockedFetch.mock.calls[0][0]).toBe("/api/tasks/2");
  });

  it("deleteTask handles a 204 response without a body", async () => {
    mockedFetch.mockResolvedValue({
      ok: true,
      status: 204,
      json: async () => {
        throw new Error("no body");
      },
    });

    const result = await deleteTask(2);

    expect(result).toEqual({ ok: true, data: null });
    expect(mockedFetch.mock.calls[0][1]).toEqual(
      expect.objectContaining({ method: "DELETE" })
    );
  });

  it("getTaskPage builds the query string from the given params", async () => {
    mockedFetch.mockResolvedValue(jsonResponse({ content: [] }));

    await getTaskPage({
      projectId: 5,
      from: "2026-07-01T00:00:00.000Z",
      to: "2026-08-01T00:00:00.000Z",
      userId: 2,
      page: 1,
      size: 10,
    });

    const url = mockedFetch.mock.calls[0][0] as string;
    expect(url).toContain("/api/tasks/page?");
    expect(url).toContain("projectId=5");
    expect(url).toContain("userId=2");
    expect(url).toContain("page=1");
    expect(url).toContain("size=10");
    expect(url).toContain("from=2026-07-01");
  });

  it("getTaskPage defaults the page size to 6", async () => {
    mockedFetch.mockResolvedValue(jsonResponse({ content: [] }));

    await getTaskPage({ scope: "own", page: 0 });

    const url = mockedFetch.mock.calls[0][0] as string;
    expect(url).toContain("scope=own");
    expect(url).toContain("size=6");
  });

  it("getRunningTask returns null on a 204 response", async () => {
    mockedFetch.mockResolvedValue({
      ok: true,
      status: 204,
      json: async () => {
        throw new Error("no body");
      },
    });

    const result = await getRunningTask();

    expect(result).toEqual({ ok: true, data: null });
    expect(mockedFetch.mock.calls[0][0]).toBe("/api/tasks/running");
  });

  it("returns the backend field errors on failure", async () => {
    mockedFetch.mockResolvedValue(
      jsonResponse({ errors: { endTime: "End time must not be before start time" } }, 400)
    );

    const result = await createTask(taskRequest);

    expect(result).toEqual({
      ok: false,
      errors: { endTime: "End time must not be before start time" },
    });
  });
});
