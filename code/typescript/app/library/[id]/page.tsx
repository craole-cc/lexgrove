import type { Metadata } from "next";
import { WordDetailClient } from "@/typescript/components/word-detail-client";
import { wordById } from "@/typescript/generated/content";
import { COPY, fill } from "@/typescript/lib/content/copy";

export async function generateMetadata({
	params,
}: {
	params: Promise<{ id: string }>;
}): Promise<Metadata> {
	const { id } = await params;
	const w = wordById(id);
	if (!w) return { title: COPY.not_found_title.meta_title };
	return {
		title: fill(COPY.word_page.title_template, { headword: w.headword }),
		description: fill(COPY.word_page.description_template, {
				headword: w.headword,
				cefr: w.cefr,
				definition: w.definition,
				example0: w.examples[0] ?? "",
			}).slice(0, 160),
		openGraph: {
			title: fill(COPY.word_page.og_title_template, { headword: w.headword }),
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
