import type { Metadata } from "next";
import { AiClient } from "@/typescript/components/ai-client";
export const metadata: Metadata = {
	title: "AI Coach",
	description:
		"Explain this word, get a sentence for your level, or receive friendly correction — with a graceful built-in fallback.",
};
export default function AiPage() {
	return <AiClient />;
}
