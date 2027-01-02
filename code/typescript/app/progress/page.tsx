import type { Metadata } from "next";
import { ProgressClient } from "@/typescript/components/progress-client";
import { COPY } from "@/typescript/lib/content/copy";
export const metadata: Metadata = {
	title: COPY.progress.meta_title,
	description:
		COPY.progress.meta_description,
};
export default function ProgressPage() {
	return <ProgressClient />;
}
