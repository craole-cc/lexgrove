import type { Metadata } from "next";
import { SettingsClient } from "@/typescript/components/settings-client";
import { COPY } from "@/typescript/lib/content/copy";
export const metadata: Metadata = {
	title: COPY.settings.meta_title,
	description:
		COPY.settings.meta_description,
};
export default function SettingsPage() {
	return <SettingsClient />;
}
