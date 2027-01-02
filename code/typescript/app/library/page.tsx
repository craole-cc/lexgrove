import type { Metadata } from "next";
import { LibraryClient } from "@/typescript/components/library-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Vocabulary Library — Phrasal Verbs, Words & Idioms",
	description:
		"Browse 580+ English phrases by CEFR level, part of speech and topic. Audio, examples, translations in 8 languages, and one-tap study collections.",
};

export default async function LibraryPage({
	searchParams,
}: {
	searchParams: Promise<{ q?: string }>;
}) {
	const params = await searchParams;
	return <LibraryClient initialQuery={params.q ?? ""} />;
}
