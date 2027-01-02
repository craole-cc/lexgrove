import type { Metadata } from "next";
import { COPY } from "@/typescript/lib/content/copy";
export const metadata: Metadata = {
	title: COPY.terms.meta_title,
	description: COPY.terms.meta_description,
};
export default function TermsPage() {
	return (
		<main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
			<h1 className="font-display text-4xl font-semibold">{COPY.terms.meta_title}</h1>
			<p className="mt-2 text-sm text-muted-foreground">
				{COPY.terms.updated_line}
			</p>
			<div className="mt-6 space-y-5 leading-relaxed text-muted-foreground [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-foreground [&_strong]:text-foreground">
				<h2>{COPY.terms.sections[0].heading}</h2>
				<p>
					{COPY.terms.sections[0].body}
				</p>
				<h2>{COPY.terms.sections[1].heading}</h2>
				<p>
					{COPY.terms.sections[1].body}
				</p>
				<h2>{COPY.terms.sections[2].heading}</h2>
				<p>
					{COPY.terms.sections[2].body}
				</p>
				<h2>{COPY.terms.sections[3].heading}</h2>
				<p>
					{COPY.terms.sections[3].body}
				</p>
				<h2>{COPY.terms.sections[4].heading}</h2>
				<p>
					{COPY.terms.sections[4].body}
				</p>
				<h2>{COPY.terms.sections[5].heading}</h2>
				<p>
					{COPY.terms.sections[5].body}
				</p>
				<h2>{COPY.terms.sections[6].heading}</h2>
				<p>
					{COPY.terms.sections[6].body}
				</p>
				<h2>{COPY.terms.sections[7].heading}</h2>
				<p>
					{COPY.terms.sections[7].body}
				</p>
			</div>
		</main>
	);
}
