import type { Metadata } from "next";
import { LandingClient } from "@/typescript/components/landing-client";
import { COPY } from "@/typescript/lib/content/copy";

export const metadata: Metadata = {
	title: COPY.home.meta_title,
	description:
		COPY.home.meta_description,
};

export default function HomePage() {
	return <LandingClient />;
}
