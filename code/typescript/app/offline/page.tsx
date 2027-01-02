import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/typescript/components/ui/button";
import { COPY } from "@/typescript/lib/content/copy";
export const metadata: Metadata = {
	title: COPY.offline.meta_title,
	description: COPY.offline.meta_description,
};
export default function OfflinePage() {
	return (
		<main className="mx-auto max-w-xl px-4 py-20 text-center">
			<p aria-hidden className="text-6xl">
				✈
			</p>
			<h1 className="mt-4 font-display text-3xl font-semibold">
				{COPY.offline.heading}
			</h1>
			<p className="mt-3 text-muted-foreground">{COPY.offline.body}</p>
			<div className="mt-6 flex justify-center gap-3">
				<Link href="/study" prefetch={false} className={buttonVariants()}>
					{COPY.offline.cta_primary}
				</Link>
				<Link
					href="/library"
					className={buttonVariants({ variant: "outline" })}
				>
					{COPY.offline.cta_secondary}
				</Link>
			</div>
		</main>
	);
}
