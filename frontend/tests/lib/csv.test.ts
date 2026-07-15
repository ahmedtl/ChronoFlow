import { downloadCsv, tasksToCsv } from "@/lib/csv";
import type { Project } from "@/types/project";
import type { Task } from "@/types/task";

const projects: Project[] = [
  {
    id: 1,
    name: "University",
    parentProjectId: null,
    members: [
      {
        userId: 1,
        firstName: "John",
        lastName: "Doe",
        email: "john@example.com",
        role: "OWNER",
      },
    ],
  },
  { id: 2, name: "SE2", parentProjectId: 1, members: [] },
];

function task(overrides: Partial<Task>): Task {
  return {
    id: 1,
    name: "Write report",
    startTime: "2026-07-04T09:00:00.000Z",
    endTime: "2026-07-04T10:30:00.000Z",
    projectIds: [1],
    userId: 1,
    ...overrides,
  };
}

describe("csv helpers", () => {
  it("tasksToCsv writes a header and one row per task", () => {
    const csv = tasksToCsv([task({ projectIds: [1, 2] })], projects);

    expect(csv.split("\n")).toEqual([
      "Task,User,Start time,End time,Duration,Projects",
      "Write report,John Doe,2026-07-04T09:00:00.000Z,2026-07-04T10:30:00.000Z,01:30:00,University; SE2",
    ]);
  });

  it("tasksToCsv escapes fields containing commas and quotes", () => {
    const csv = tasksToCsv(
      [task({ name: 'Fix "login", part 2' })],
      projects
    );

    expect(csv.split("\n")[1]).toContain('"Fix ""login"", part 2"');
  });

  it("tasksToCsv leaves end time and duration empty for running tasks", () => {
    const csv = tasksToCsv([task({ endTime: null })], projects);

    expect(csv.split("\n")[1]).toBe(
      "Write report,John Doe,2026-07-04T09:00:00.000Z,,,University"
    );
  });

  it("tasksToCsv falls back to ids for unknown users and projects", () => {
    const csv = tasksToCsv([task({ userId: 99, projectIds: [42] })], projects);

    expect(csv.split("\n")[1]).toContain("User 99");
    expect(csv.split("\n")[1]).toContain("Project 42");
  });

  it("downloadCsv triggers a browser download and cleans up", () => {
    const createObjectURL = jest.fn(() => "blob:csv");
    const revokeObjectURL = jest.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const click = jest
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    downloadCsv("tasks.csv", "a,b");

    expect(createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
    expect(click).toHaveBeenCalled();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:csv");
    click.mockRestore();
  });
});
