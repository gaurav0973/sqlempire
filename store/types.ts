export const PROGRESS_VERSION = 5;

export interface ProblemProgress {
  solved: boolean;
  /** Number of answer submissions made before solving. */
  attempts: number;
  /** Highest number of hints ever revealed (0 to 3). */
  hintsUsed: number;
  lastQuery?: string;
  solvedAt?: string;
}

/** What a learner did on one calendar day (their own time zone). Feeds the streak and the activity graph. */
export interface DayActivity {
  /** Submissions made (right or wrong). */
  attempts: number;
  /** Problems solved for the first time. */
  solves: number;
  /** Lesson tasks passed for the first time. */
  tasks: number;
}

export interface ProgressState {
  version: typeof PROGRESS_VERSION;
  /** Keyed by problem slug, so reordering problems never mixes up progress. */
  problems: Record<string, ProblemProgress>;
  /** Lesson slug -> the task numbers (0-based) the learner has passed. Never counts towards "N / 50". */
  lessons: Record<string, number[]>;
  /** Keyed by local day, "YYYY-MM-DD". One small entry per day the learner was active. */
  activity: Record<string, DayActivity>;
  settings: { speed: number };
}

export function emptyProgress(): ProgressState {
  return {
    version: PROGRESS_VERSION,
    problems: {},
    lessons: {},
    activity: {},
    settings: { speed: 1 },
  };
}

/**
 * Persistence boundary. The UI only talks to this interface, so a server-backed implementation
 * (with auth) can replace localStorage later without touching components.
 */
export interface ProgressStore {
  readonly kind: "local" | "memory" | "remote";
  /** Set when the store had to degrade (e.g. storage unavailable). */
  readonly degradedReason?: string;
  load(): Promise<ProgressState>;
  save(state: ProgressState): Promise<void>;
  clear(): Promise<void>;
}
