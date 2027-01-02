"use client";
import { useRouter } from "next/navigation";
import { Button } from "@/typescript/components/ui/button";
import { COPY, fill } from "@/typescript/lib/content/copy";

export default function ErrorPage({
	error,
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	const router = useRouter();
	return (
		<main className="mx-auto max-w-xl px-4 py-20 text-center" role="alert">
			<h1 className="font-display text-3xl font-semibold">
				{COPY.error_page.heading}
			</h1>
			<p className="mt-3 text-muted-foreground">{COPY.error_page.body}</p>
			{error.digest ? (
				<p className="mt-2 text-xs text-muted-foreground">
					{fill(COPY.error_page.reference, { digest: error.digest })}
				</p>
			) : null}
			<div className="mt-6 flex justify-center gap-3">
				<Button onClick={reset}>{COPY.error_page.try_again}</Button>
				<Button
					variant="outline"
					onClick={() => {
						router.push("/");
					}}
				>
					{COPY.error_page.go_home}
				</Button>
			</div>
		</main>
	);
}
