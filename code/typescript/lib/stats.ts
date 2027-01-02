import { masteryBand } from "./srs";
import { dayKey, lastNDays } from "./streak";
import type { ReviewLog, UserWordState } from "./types";
import type {
	Collection,
	WordEntry,
} from "@/typescript/generated/content/types";

export interface MasteryCounts {
	new: number;
	learning: number;
	review: number;
	mastered: number;
	total: number;
}

export function masteryCounts(
	words: WordEntry[],
	states: Record<string, UserWordState>,
	known: string[],
): MasteryCounts {
	const counts: MasteryCounts = {
		new: 0,
		learning: 0,
		review: 0,
		mastered: 0,
		total: words.length,
	};
	for (const w of words) {
		if (known.includes(w.id)) {
			counts.mastered += 1;
			continue;
		}
		counts[masteryBand(states[w.id])] += 1;
	}
	return counts;
}

export function retentionRate(reviews: ReviewLog[]): number | null {
	if (!reviews.length) return null;
	const correct = reviews.filter((r) => r.correct).length;
	return Math.round((correct / reviews.length) * 100);
}

export function activitySeries(
	reviews: ReviewLog[],
	timeZone: string,
	days = 30,
	today = new Date(),
) {
	const keys = lastNDays(dayKey(today, timeZone), days);
	const byDay = new Map<string, { cards: number; ms: number }>();
	for (const r of reviews) {
		const k = dayKey(new Date(r.reviewedAt), timeZone);
		const cur = byDay.get(k) ?? { cards: 0, ms: 0 };
		cur.cards += 1;
		cur.ms += r.durationMs || 18000;
		byDay.set(k, cur);
	}
	return keys.map((k) => {
		const v = byDay.get(k) ?? { cards: 0, ms: 0 };
		return {
			day: k.slice(5),
			fullDay: k,
			cards: v.cards,
			minutes: Math.round((v.ms / 60000) * 10) / 10,
		};
	});
}

export function heatmapDays(
	reviews: ReviewLog[],
	timeZone: string,
	weeksLong = 5,
	today = new Date(),
) {
	const total = weeksLong * 7;
	const keys = lastNDays(dayKey(today, timeZone), total);
	const counts = new Map<string, number>();
	for (const r of reviews) {
		const k = dayKey(new Date(r.reviewedAt), timeZone);
		counts.set(k, (counts.get(k) ?? 0) + 1);
	}
	return keys.map((k) => ({ day: k, count: counts.get(k) ?? 0 }));
}

export function perCollectionMastery(
	collections: Collection[],
	words: WordEntry[],
	states: Record<string, UserWordState>,
	known: string[],
) {
	const byId = new Map(words.map((w) => [w.id, w]));
	return collections.map((collection) => {
		const collectionWords = collection.wordIds
			.map((id) => byId.get(id))
			.filter(Boolean) as WordEntry[];
		const counts = masteryCounts(collectionWords, states, known);
		const pct = collectionWords.length
			? Math.round(
					((counts.mastered + counts.review) / collectionWords.length) * 100,
				)
			: 0;
		return { collection, counts, pct, total: collectionWords.length };
	});
}

export function recommendedCollection(
	collections: Collection[],
	level: string,
	goal: string,
): Collection | undefined {
	return (
		collections.find((d) => d.goal === goal && d.cefr === level) ??
		collections.find((d) => d.goal === goal) ??
		collections.find((d) => d.cefr === level) ??
		collections[0]
	);
}
