import type { Metadata } from "next";
import { PracticeClient } from "@/typescript/components/practice-client";
import { COPY } from "@/typescript/lib/content/copy";
export const metadata: Metadata = {
	title: COPY.practice.meta_title,
	description:
		COPY.practice.meta_description,
};
export default function PracticePage() {
	return <PracticeClient />;
}
