import type { Metadata } from "next";
import { DictionaryClient } from "@/next/components/dictionary-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Dictionary — Definitions, Thesaurus & Real Examples",
	description:
		"Look up any English word: its definition, related words and synonyms, example sentences with audio, and real-speaker video clips. Starts with Lexgrove's own entries and falls back to that_word.",
};

type TabParam = "definition" | "related" | "examples";

function isTabParam(v: string | undefined): v is TabParam {
	return v === "definition" || v === "related" || v === "examples";
}

export default async function DictionaryPage({
	searchParams,
}: {
	searchParams: Promise<{ q?: string; tab?: string }>;
}) {
	const params = await searchParams;
	const q = (params.q ?? "").slice(0, 64);
	const tab = isTabParam(params.tab) ? params.tab : "definition";
	return <DictionaryClient key={q} initialQuery={q} initialTab={tab} />;
}
