import type { Metadata } from "next";
import { AdminClient } from "@/next/components/admin-client";
export const metadata: Metadata = {
	title: "Admin",
	description:
		"Manage words, collections, CSV imports and view basic analytics.",
	robots: { index: false, follow: false },
};
export default function AdminPage() {
	return <AdminClient />;
}
