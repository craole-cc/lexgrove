import { COPY } from "@/typescript/lib/content/copy";

export default function Loading() {
	return (
		<main
			className="mx-auto max-w-6xl px-4 py-12"
			aria-busy="true"
			aria-label={COPY.loading_page.aria_label}
		>
			<div className="h-10 w-64 animate-pulse rounded-xl bg-muted" />
			<div className="mt-4 h-5 w-96 max-w-full animate-pulse rounded-lg bg-muted" />
			<div className="mt-8 grid gap-4 sm:grid-cols-3">
				{[0, 1, 2].map((i) => (
					<div key={i} className="h-40 animate-pulse rounded-2xl bg-muted" />
				))}
			</div>
			<p className="sr-only">{COPY.loading_page.sr_text}</p>
		</main>
	);
}
