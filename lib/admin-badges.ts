import { badgesFor, type Stats } from "./gamify";

const none: Stats = {
  solved: 0,
  hard: 0,
  noHint: 0,
  sectionsCleared: 0,
  sections: 1,
  lessonsDone: 0,
  lessons: 1,
  tasks: 0,
  bestStreak: 0,
  activeDays: 0,
  attempts: 0,
  actions: 0,
};

/** Every badge the site has: its id, name and what earns it. An admin can grant any of them. */
export const ALL_BADGES = badgesFor(none).map(({ id, name, hint }) => ({ id, name, hint }));
