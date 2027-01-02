import type { Metadata } from "next";
import { WordDetailClient } from "@/typescript/components/word-detail-client";
import { wordById } from "@/typescript/generated/content";

export async function generateMetadata({
	params,
}: {
	params: Promise<{ id: string }>;
}): Promise<Metadata> {
	const { id } = await params;
	const w = wordById(id);
	if (!w) return { title: "Word not found" };
	return {
		title: `${w.headword} — meaning, examples & audio`,
		description:
			`${w.headword} (${w.cefr}): ${w.definition}. ${w.examples[0] ?? ""}`.slice(
				0,
				160,
			),
		openGraph: {
			title: `${w.headword} · Lexgrove`,
			description: w.definition,
			type: "website",
		},
	};
}

export default async function WordPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	return <WordDetailClient id={id} />;
}
