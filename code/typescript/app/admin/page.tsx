import type { Metadata } from "next";
import { AdminClient } from "@/typescript/components/admin-client";
import { COPY } from "@/typescript/lib/content/copy";
export const metadata: Metadata = {
	title: COPY.admin.meta_title,
	description:
		COPY.admin.meta_description,
	robots: { index: false, follow: false },
};
export default function AdminPage() {
	return <AdminClient />;
}
