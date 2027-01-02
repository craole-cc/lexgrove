import type { Metadata } from "next";
import { SettingsClient } from "@/typescript/components/settings-client";
export const metadata: Metadata = {
	title: "Settings",
	description:
		"Daily goal, reminders, theme, accent colour, voice, language, export and account deletion.",
};
export default function SettingsPage() {
	return <SettingsClient />;
}
