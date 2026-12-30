import type { AchievementCtx, AchievementDef } from "./types";

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: "first-steps",
    title: "First Steps",
    description: "Review your first card",
    icon: "Footprints",
    check: (c) => c.totalReviewed >= 1,
  },
  {
    id: "first-100",
    title: "First 100 Words",
    description: "Review 100 cards in total",
    icon: "Trophy",
    check: (c) => c.totalReviewed >= 100,
  },
  {
    id: "century-words",
    title: "Word Explorer",
    description: "Review 50 different words",
    icon: "Compass",
    check: (c) => c.uniqueWords >= 50,
  },
  {
    id: "streak-7",
    title: "7-Day Streak",
    description: "Study 7 days in a row",
    icon: "Flame",
    check: (c) => c.streak >= 7,
  },
  {
    id: "streak-30",
    title: "Unstoppable",
    description: "Study 30 days in a row",
    icon: "Rocket",
    check: (c) => c.streak >= 30,
  },
  {
    id: "master-25",
    title: "Master Builder",
    description: "Master 25 words",
    icon: "Crown",
    check: (c) => c.mastered >= 25,
  },
  {
    id: "master-100",
    title: "Vocabulary Giant",
    description: "Master 100 words",
    icon: "Gem",
    check: (c) => c.mastered >= 100,
  },
  {
    id: "perfect-round",
    title: "Perfect Round",
    description: "Finish a study session with 100% accuracy",
    icon: "Target",
    check: (c) => c.perfectRounds >= 1,
  },
  {
    id: "speed-20",
    title: "Speed Demon",
    description: "Score 20+ in the speed round",
    icon: "Zap",
    check: (c) => c.bestSpeed >= 20,
  },
  {
    id: "speed-35",
    title: "Lightning",
    description: "Score 35+ in the speed round",
    icon: "Bolt",
    check: (c) => c.bestSpeed >= 35,
  },
  {
    id: "sessions-20",
    title: "Committed Learner",
    description: "Complete 20 study sessions",
    icon: "BookOpen",
    check: (c) => c.sessions >= 20,
  },
  {
    id: "daily-5",
    title: "Daily Regular",
    description: "Complete 5 daily challenges",
    icon: "CalendarCheck",
    check: (c) => c.dailyChallenges >= 5,
  },
];

export function newlyUnlocked(
  ctx: AchievementCtx,
  already: Record<string, string>,
): string[] {
  return ACHIEVEMENTS.filter((a) => !already[a.id] && a.check(ctx)).map(
    (a) => a.id,
  );
}

export function achievementById(id: string) {
  return ACHIEVEMENTS.find((a) => a.id === id);
}
