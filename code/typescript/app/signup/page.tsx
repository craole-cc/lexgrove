import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/typescript/components/auth-form";
import { COPY } from "@/typescript/lib/content/copy";
import { Skeleton } from "@/typescript/components/ui/controls";
export const metadata: Metadata = {
	title: COPY.signup.meta_title,
	description:
		COPY.signup.meta_description,
};
export default function SignupPage() {
	return (
		<main className="mx-auto max-w-lg px-4 py-12">
			<Suspense fallback={<Skeleton className="h-96 w-full" />}>
				<AuthForm mode="signup" />
			</Suspense>
		</main>
	);
}
