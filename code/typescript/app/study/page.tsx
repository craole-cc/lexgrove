import type { Metadata } from "next";
import { Suspense } from "react";
import { StudyClient } from "@/typescript/components/study-client";
import { COPY } from "@/typescript/lib/content/copy";
import { Skeleton } from "@/typescript/components/ui/controls";

export const metadata: Metadata = {
	title: COPY.study.meta_title,
	description:
		COPY.study.meta_description,
};

export default function StudyPage() {
	return (
		<Suspense
			fallback={
				<main className="mx-auto max-w-2xl px-4 py-10" aria-busy="true">
					<Skeleton className="h-72 w-full" />
					<p className="mt-3 text-sm text-muted-foreground">
						Preparing your session…
					</p>
				</main>
			}
		>
			<StudyClient />
		</Suspense>
	);
}
