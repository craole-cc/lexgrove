import type { Metadata } from "next";
import { LibraryClient } from "@/typescript/components/library-client";
import { COPY } from "@/typescript/lib/content/copy";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: COPY.library.meta_title,
	description:
		COPY.library.meta_description,
};

export default async function LibraryPage({
	searchParams,
}: {
	searchParams: Promise<{ q?: string }>;
}) {
	const params = await searchParams;
	return <LibraryClient initialQuery={params.q ?? ""} />;
}
