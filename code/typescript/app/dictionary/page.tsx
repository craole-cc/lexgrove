import type { Metadata } from "next";
import { DictionaryClient } from "@/typescript/components/dictionary-client";
import { COPY } from "@/typescript/lib/content/copy";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: COPY.dictionary.meta_title,
	description:
		COPY.dictionary.meta_description,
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
