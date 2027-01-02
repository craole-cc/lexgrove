import type { Metadata } from "next";
import { AiClient } from "@/typescript/components/ai-client";
import { COPY } from "@/typescript/lib/content/copy";
export const metadata: Metadata = {
	title: COPY.ai.meta_title,
	description:
		COPY.ai.meta_description,
};
export default function AiPage() {
	return <AiClient />;
}
