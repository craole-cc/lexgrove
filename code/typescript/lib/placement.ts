import type { Cefr } from "@/typescript/generated/content/types";
import { COPY } from "@/typescript/lib/content/copy";

export interface PlacementQuestion {
	id: string;
	level: Cefr;
	skill: string;
	prompt: string;
	options: string[];
	answer: number;
	explanation: string;
}

const PLACEMENT_META: { id: string; level: Cefr; answer: number }[] = [
	{ id: "q1", level: "A1", answer: 1 },
	{ id: "q2", level: "A1", answer: 1 },
	{ id: "q3", level: "A2", answer: 1 },
	{ id: "q4", level: "A2", answer: 2 },
	{ id: "q5", level: "B1", answer: 2 },
	{ id: "q6", level: "B1", answer: 3 },
	{ id: "q7", level: "B2", answer: 1 },
	{ id: "q8", level: "B2", answer: 0 },
	{ id: "q9", level: "C1", answer: 1 },
	{ id: "q10", level: "C1", answer: 0 },
];

export const PLACEMENT: PlacementQuestion[] = PLACEMENT_META.map((m, i) => ({
	...m,
	skill: COPY.placement_test.questions[i].skill,
	prompt: COPY.placement_test.questions[i].prompt,
	options: [...COPY.placement_test.questions[i].options],
	explanation: COPY.placement_test.questions[i].explanation,
}));

const POINTS: Record<Cefr, number> = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5 };

export function estimateLevel(answers: number[]): {
	level: Cefr;
	ratio: number;
	correctBySkill: Record<string, { right: number; total: number }>;
} {
	let earned = 0;
	let possible = 0;
	const bySkill: Record<string, { right: number; total: number }> = {};
	PLACEMENT.forEach((q, i) => {
		possible += POINTS[q.level];
		const ok = answers[i] === q.answer;
		if (ok) earned += POINTS[q.level];
		bySkill[q.skill] ??= { right: 0, total: 0 };
		bySkill[q.skill].total += 1;
		if (ok) bySkill[q.skill].right += 1;
	});
	const ratio = possible ? earned / possible : 0;
	const level: Cefr =
		ratio < 0.18
			? "A1"
			: ratio < 0.38
				? "A2"
				: ratio < 0.6
					? "B1"
					: ratio < 0.82
						? "B2"
						: "C1";
	return { level, ratio, correctBySkill: bySkill };
}

export const LEVEL_INFO: Record<Cefr, string> = {
	A1: COPY.placement_test.level_info.A1,
	A2: COPY.placement_test.level_info.A2,
	B1: COPY.placement_test.level_info.B1,
	B2: COPY.placement_test.level_info.B2,
	C1: COPY.placement_test.level_info.C1,
};
