export const PROGRESS_VERSION = 2;

export interface LevelProgress {
  completed: boolean;
  /** Best star count achieved (0–3). */
  stars: number;
  /** Highest number of hints ever revealed. */
  hintsUsed: number;
  /** Number of answer checks made. */
  attempts: number;
  /** XP awarded so far for this level. */
  xpAwarded: number;
  lastQuery?: string;
  completedAt?: string;
}

export interface ProgressState {
  version: typeof PROGRESS_VERSION;
  xp: number;
  levels: Record<string, LevelProgress>;
  streak: { current: number; best: number; lastActiveDay: string | null };
  /** Learner chose to skip sequential unlocking. */
  jumpAhead: boolean;
  settings: { reducedMotion: "system" | "on" | "off"; speed: number };
}

export function emptyProgress(): ProgressState {
  return {
    version: PROGRESS_VERSION,
    xp: 0,
    levels: {},
    streak: { current: 0, best: 0, lastActiveDay: null },
    jumpAhead: false,
    settings: { reducedMotion: "system", speed: 1 },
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
