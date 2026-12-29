import type { Metadata } from "next";
import { LandingClient } from "@/components/landing-client";

export const metadata: Metadata = {
  title: "Learn Real English Phrasal Verbs & Vocabulary",
  description: "Master 225+ phrasal verbs, 310+ words and 50+ idioms with FSRS spaced repetition, games and an AI coach. Free plan, A1–C1, works offline.",
};

export default function HomePage() {
  return <LandingClient />;
}
