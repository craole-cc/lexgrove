import { Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/typescript/components/ui/button";
import { FEATURES } from "@/typescript/lib/features";
import { COPY } from "@/typescript/lib/content/copy";

export const metadata: Metadata = {
	title: COPY.pricing.meta_title,
	description: COPY.pricing.meta_description,
};

const ROWS: readonly {
	label: string;
	free: boolean | string;
	pro: boolean | string;
}[] = COPY.pricing.rows;

function Cell({ v }: { v: boolean | string }) {
	if (v === true)
		return (
			<span className="inline-flex items-center gap-1 font-medium text-accent">
				<Check className="size-4" aria-hidden />
				{COPY.pricing.cell_included}
			</span>
		);
	if (v === false) return <span className="text-muted-foreground">—</span>;
	return <span className="font-medium">{v}</span>;
}

export default function PricingPage() {
	return (
		<main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
			<h1 className="text-center font-display text-4xl font-semibold">
				{COPY.pricing.heading}
			</h1>
			<p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
				{COPY.pricing.lede}
			</p>
			{!FEATURES.billing ? (
				<p
					role="status"
					className="mx-auto mt-5 max-w-xl rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-center text-sm"
				>
					<strong>{COPY.pricing.note_bold}</strong> {COPY.pricing.note_text}
				</p>
			) : null}
			<div className="mt-8 grid gap-5 sm:grid-cols-2">
				<article className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
					<h2 className="font-display text-2xl font-semibold">
						{COPY.pricing.free_name}
					</h2>
					<p className="mt-1 font-display text-4xl font-bold">
						{COPY.pricing.free_price}
						<span className="text-base font-normal text-muted-foreground">
							{" "}
							{COPY.pricing.per_month}
						</span>
					</p>
					<p className="mt-3 text-sm text-muted-foreground">
						{COPY.pricing.free_tagline}
					</p>
					<Link
						href="/signup"
						className={`${buttonVariants({ variant: "outline" })} mt-5 w-full`}
					>
						{COPY.pricing.free_cta}
					</Link>
				</article>
				<article className="rounded-2xl border-2 border-primary bg-card p-6 shadow-[var(--shadow-soft)]">
					<h2 className="font-display text-2xl font-semibold">
						{COPY.pricing.pro_name}
					</h2>
					<p className="mt-1 font-display text-4xl font-bold">
						{COPY.pricing.pro_price}
						<span className="text-base font-normal text-muted-foreground">
							{" "}
							{COPY.pricing.per_month_yearly}
						</span>
					</p>
					<p className="mt-3 text-sm text-muted-foreground">
						{COPY.pricing.pro_tagline}
					</p>
					<Link
						href="/signup?plan=pro"
						className={`${buttonVariants()} mt-5 w-full`}
					>
						{FEATURES.billing
							? COPY.pricing.pro_cta_trial
							: COPY.pricing.pro_cta_join}
					</Link>
				</article>
			</div>
			<div className="mt-8 overflow-x-auto rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
				<table className="w-full min-w-[560px] text-left text-sm">
					<caption className="sr-only">{COPY.pricing.caption}</caption>
					<thead>
						<tr className="border-b border-border bg-muted/60">
							<th scope="col" className="px-4 py-3">
								{COPY.pricing.col_feature}
							</th>
							<th scope="col" className="px-4 py-3">
								{COPY.pricing.free_name}
							</th>
							<th scope="col" className="px-4 py-3">
								{COPY.pricing.pro_name}
							</th>
						</tr>
					</thead>
					<tbody>
						{ROWS.map(({ label, free, pro }) => (
							<tr key={label} className="border-b border-border last:border-0">
								<th scope="row" className="px-4 py-3 font-medium">
									{label}
								</th>
								<td className="px-4 py-3">
									<Cell v={free} />
								</td>
								<td className="px-4 py-3">
									<Cell v={pro} />
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
			<p className="mt-6 text-center text-sm text-muted-foreground">
				{COPY.pricing.foot_before}{" "}
				<Link className="text-primary underline" href="/contact">
					{COPY.pricing.foot_link}
				</Link>
				{COPY.pricing.foot_after}
			</p>
		</main>
	);
}
