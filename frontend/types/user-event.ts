/** Pushed by the backend to `/topic/users/{id}/events` when data visible
 * to the user changes from the outside. */
export interface UserEvent {
  type: "PROJECT_SHARED" | "PROJECT_DELETED" | "TASKS_CHANGED";
}
