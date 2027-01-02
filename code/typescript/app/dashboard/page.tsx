import type { Metadata } from "next";
import { DashboardClient } from "@/typescript/components/dashboard-client";
import { COPY } from "@/typescript/lib/content/copy";
export const metadata: Metadata = {
	title: COPY.dashboard.meta_title,
	description:
		COPY.dashboard.meta_description,
};
export default function DashboardPage() {
	return <DashboardClient />;
}
