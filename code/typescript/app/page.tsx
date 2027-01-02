import type { Metadata } from "next";
import { LandingClient } from "@/typescript/components/landing-client";

export const metadata: Metadata = {
	title: "Grow your words — vocabulary & phrasal verbs",
	description:
		"Grow your vocabulary: 225+ English phrasal verbs, 310+ words and 50+ idioms with FSRS spaced repetition, games and an AI coach. Free plan, A1–C1, works offline.",
};

export default function HomePage() {
	return <LandingClient />;
}
