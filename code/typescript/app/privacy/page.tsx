import type { Metadata } from "next";
import { COPY } from "@/typescript/lib/content/copy";
export const metadata: Metadata = {
	title: COPY.privacy.meta_title,
	description:
		COPY.privacy.meta_description,
};
export default function PrivacyPage() {
	return (
		<main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
			<h1 className="font-display text-4xl font-semibold">{COPY.privacy.meta_title}</h1>
			<p className="mt-2 text-sm text-muted-foreground">
				{COPY.privacy.updated_line}
			</p>
			<div className="prose-sm mt-6 space-y-5 leading-relaxed text-muted-foreground [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-foreground [&_strong]:text-foreground">
				<p>
					<strong>{COPY.privacy.intro_bold}</strong> {COPY.privacy.intro_text}
				</p>
				<h2>{COPY.privacy.collect_heading}</h2>
				<p>
					<strong>{COPY.privacy.account_bold}</strong> {COPY.privacy.account_text}
				</p>
				<p>
					<strong>{COPY.privacy.learning_bold}</strong> {COPY.privacy.learning_before} <em>{COPY.privacy.learning_em}</em> {COPY.privacy.learning_after}
				</p>
				<p>
					<strong>{COPY.privacy.messages_bold}</strong> {COPY.privacy.messages_text}
				</p>
				<p>
					<strong>{COPY.privacy.ai_bold}</strong> {COPY.privacy.ai_text}
				</p>
				<h2>{COPY.privacy.nodont_heading}</h2>
				<p>
					{COPY.privacy.nodont_text}
				</p>
				<h2>{COPY.privacy.choices_heading}</h2>
				<p>
					{COPY.privacy.choices_text}
				</p>
				<h2>{COPY.privacy.security_heading}</h2>
				<p>
					{COPY.privacy.security_text}
				</p>
				<h2>{COPY.privacy.children_heading}</h2>
				<p>
					{COPY.privacy.children_text}
				</p>
				<h2>{COPY.privacy.changes_heading}</h2>
				<p>
					{COPY.privacy.changes_text}
				</p>
			</div>
		</main>
	);
}
