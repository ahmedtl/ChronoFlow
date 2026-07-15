export interface Notification {
  id: number;
  projectId: number | null;
  message: string;
  isRead: boolean;
  createdAt: string;
}

/** Maximum number of notifications the backend returns (latest first). */
export const NOTIFICATION_LIMIT = 10;
