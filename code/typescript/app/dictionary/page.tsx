import type { Metadata } from "next";
import { DictionaryClient } from "@/typescript/components/dictionary-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Dictionary — Give a word a little time",
	description:
		"Start with a word and leave with a scene in your mind, its sound in your ear, and sentences of your own. Look up any English word in Lexgrove, with live that_word fallback.",
};

type TabParam = "plant" | "grow" | "reap";

const TAB_ALIASES: Record<string, TabParam> = {
	definition: "plant",
	plant: "plant",
	related: "grow",
	grow: "grow",
	examples: "reap",
	reap: "reap",
};

function isTabParam(v: string | undefined): v is TabParam {
	return v === "plant" || v === "grow" || v === "reap";
}

export default async function DictionaryPage({
	searchParams,
}: {
	searchParams: Promise<{ q?: string; tab?: string }>;
}) {
	const params = await searchParams;
	const q = (params.q ?? "").slice(0, 64);
	const tab = isTabParam(params.tab)
		? params.tab
		: (TAB_ALIASES[params.tab ?? ""] ?? "plant");
	return <DictionaryClient key={q} initialQuery={q} initialTab={tab} />;
}
