import type { AchievementCtx, AchievementDef } from "./types";
import { COPY } from "@/typescript/lib/content/copy";

const ACHIEVEMENT_META: {
	id: string;
	icon: string;
	check: AchievementDef["check"];
}[] = [
	{ id: "first-steps", icon: "Footprints", check: (c) => c.totalReviewed >= 1 },
	{ id: "first-100", icon: "Trophy", check: (c) => c.totalReviewed >= 100 },
	{ id: "century-words", icon: "Compass", check: (c) => c.uniqueWords >= 50 },
	{ id: "streak-7", icon: "Flame", check: (c) => c.streak >= 7 },
	{ id: "streak-30", icon: "Rocket", check: (c) => c.streak >= 30 },
	{ id: "master-25", icon: "Crown", check: (c) => c.mastered >= 25 },
	{ id: "master-100", icon: "Gem", check: (c) => c.mastered >= 100 },
	{ id: "perfect-round", icon: "Target", check: (c) => c.perfectRounds >= 1 },
	{ id: "speed-20", icon: "Zap", check: (c) => c.bestSpeed >= 20 },
	{ id: "speed-35", icon: "Bolt", check: (c) => c.bestSpeed >= 35 },
	{ id: "sessions-20", icon: "BookOpen", check: (c) => c.sessions >= 20 },
	{
		id: "daily-5",
		icon: "CalendarCheck",
		check: (c) => c.dailyChallenges >= 5,
	},
];

export const ACHIEVEMENTS: AchievementDef[] = ACHIEVEMENT_META.map((m, i) => ({
	...m,
	title: COPY.achievements.entries[i].title,
	description: COPY.achievements.entries[i].description,
}));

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
