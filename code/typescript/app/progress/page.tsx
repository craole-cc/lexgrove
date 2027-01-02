import type { Metadata } from "next";
import { ProgressClient } from "@/typescript/components/progress-client";
export const metadata: Metadata = {
	title: "Progress & Statistics",
	description:
		"Charts, per-collection mastery and achievements for your Lexgrove learning.",
};
export default function ProgressPage() {
	return <ProgressClient />;
}
