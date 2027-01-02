import type { Metadata } from "next";
import { PracticeClient } from "@/typescript/components/practice-client";
export const metadata: Metadata = {
	title: "Practice Games",
	description:
		"Speed round, phrasal verb builder and the daily challenge — practice that feeds your spaced-repetition schedule.",
};
export default function PracticePage() {
	return <PracticeClient />;
}
