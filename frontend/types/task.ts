export interface Task {
  id: number;
  name: string;
  /** ISO-8601 timestamp */
  startTime: string;
  /** ISO-8601 timestamp, null while the timer is running */
  endTime: string | null;
  projectIds: number[];
  /** id of the user who created the task */
  userId: number;
}

export interface TaskRequest {
  name: string;
  startTime: string;
  endTime: string | null;
  projectIds: number[];
}

export interface MemberTime {
  userId: number;
  totalTrackedTimeMs: number;
}

/** A page of tasks plus pagination metadata and summaries of the full set. */
export interface PagedTasks {
  content: Task[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
  totalTrackedTimeMs: number;
  memberTotals: MemberTime[];
}
