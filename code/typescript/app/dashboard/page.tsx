import type { Metadata } from "next";
import { DashboardClient } from "@/typescript/components/dashboard-client";
export const metadata: Metadata = {
	title: "Dashboard",
	description:
		"Your Lexgrove dashboard: today's session, streak, mastery and study-time chart.",
};
export default function DashboardPage() {
	return <DashboardClient />;
}
