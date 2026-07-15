/** One calendar day of tracked activity, aggregated by the backend in the
 * user's time zone. `date` is a local "YYYY-MM-DD" string. */
export interface DailyActivity {
  date: string;
  totalTimeMs: number;
  taskCount: number;
}
