"use client";
import { Volume2 } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/typescript/components/ui/button";
import { APP_VERSION } from "@/typescript/lib/build-info";
import { useStore } from "@/typescript/lib/store";
import { COPY, fill } from "@/typescript/lib/content/copy";
import { cn, highlight } from "@/typescript/lib/utils";

export function SpeakButton({
	text,
	label,
	className,
}: {
	text: string;
	label?: string;
	className?: string;
}) {
	const { state } = useStore();
	const [speaking, setSpeaking] = useState(false);
	function speakNow() {
		if (typeof window === "undefined" || !("speechSynthesis" in window)) {
			toast.error(COPY.shared.speech_unsupported);
			return;
		}
		window.speechSynthesis.cancel();
		const u = new SpeechSynthesisUtterance(text);
		u.lang = "en-US";
		u.rate = state.settings.voiceRate;
		u.pitch = state.settings.voicePitch;
		const voices = window.speechSynthesis.getVoices();
		const en =
			voices.find((v) => v.lang?.toLowerCase().startsWith("en")) ?? voices[0];
		if (en) u.voice = en;
		u.onstart = () => setSpeaking(true);
		u.onend = () => setSpeaking(false);
		u.onerror = () => setSpeaking(false);
		window.speechSynthesis.speak(u);
	}
	return (
		<Button
			type="button"
			variant="secondary"
			size="icon"
			onClick={speakNow}
			aria-label={label ?? fill(COPY.shared.listen_to, { text })}
			className={cn(className, speaking && "ring-2 ring-primary")}
		>
			<Volume2 className={speaking ? "animate-pulse" : undefined} />
		</Button>
	);
}

export function Highlighted({ text, query }: { text: string; query: string }) {
	const parts = highlight(text, query);
	return (
		<>
			{parts.map((p, i) => {
				const key = `${i}-${p.hit}-${p.text.slice(0, 20)}`;
				return p.hit ? (
					<mark key={key} className="mark-hit">
						{p.text}
					</mark>
				) : (
					<span key={key}>{p.text}</span>
				);
			})}
		</>
	);
}

export function EmptyState({
	title,
	description,
	actionLabel,
	actionHref,
}: {
	title: string;
	description: string;
	actionLabel?: string;
	actionHref?: string;
}) {
	return (
		<div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
			<div aria-hidden className="font-display text-5xl text-primary">
				“?”
			</div>
			<h3 className="font-display text-xl font-semibold">{title}</h3>
			<p className="max-w-md text-sm text-muted-foreground">{description}</p>
			{actionLabel && actionHref ? (
				<Link href={actionHref} className={buttonVariants()}>
					{actionLabel}
				</Link>
			) : null}
		</div>
	);
}

export function Reveal({
	children,
	delay = 0,
	className,
}: {
	children: React.ReactNode;
	delay?: number;
	className?: string;
}) {
	return (
		<motion.div
			className={className}
			initial={{ opacity: 0, y: 18 }}
			whileInView={{ opacity: 1, y: 0 }}
			viewport={{ once: true, margin: "-60px" }}
			transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
		>
			{children}
		</motion.div>
	);
}

export function CefrBadge({ level }: { level: string }) {
	const colors: Record<string, string> = {
		A1: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100",
		A2: "bg-teal-100 text-teal-900 dark:bg-teal-900 dark:text-teal-100",
		B1: "bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100",
		B2: "bg-orange-100 text-orange-900 dark:bg-orange-900 dark:text-orange-100",
		C1: "bg-rose-100 text-rose-900 dark:bg-rose-900 dark:text-rose-100",
	};
	return (
		<span
			className={cn(
				"inline-flex rounded-full px-2 py-0.5 text-xs font-bold",
				colors[level] ?? "bg-muted",
			)}
		>
			{level}
		</span>
	);
}

export function PageHeader({
	title,
	subtitle,
	children,
}: {
	title: string;
	subtitle?: string;
	children?: React.ReactNode;
}) {
	return (
		<div className="mb-6 flex flex-wrap items-start justify-between gap-4">
			<div>
				<h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
					{title}
				</h1>
				{subtitle ? (
					<p className="mt-1.5 max-w-2xl text-muted-foreground">{subtitle}</p>
				) : null}
			</div>
			{children}
		</div>
	);
}

export function Footer({ buildRevision = "" }: { buildRevision?: string }) {
	return (
		<footer className="border-t border-border bg-card/60">
			<div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-4">
				<div>
					<p className="font-display text-xl font-semibold">
						{COPY.shared.footer_brand}
					</p>
					<p className="mt-2 text-sm text-muted-foreground">
						{COPY.shared.footer_tagline}
					</p>
				</div>
				<nav
					aria-label={COPY.shared.nav_product_aria}
					className="space-y-2 text-sm"
				>
					<p className="font-semibold">{COPY.shared.heading_product}</p>
					<Link className="block hover:text-primary" href="/library">
						{COPY.shared.link_library}
					</Link>
					<Link className="block hover:text-primary" href="/dictionary">
						{COPY.shared.link_dictionary}
					</Link>
					<Link
						className="block hover:text-primary"
						href="/practice"
						prefetch={false}
					>
						{COPY.shared.link_practice}
					</Link>
					<Link className="block hover:text-primary" href="/pricing">
						{COPY.shared.link_pricing}
					</Link>
				</nav>
				<nav
					aria-label={COPY.shared.nav_company_aria}
					className="space-y-2 text-sm"
				>
					<p className="font-semibold">{COPY.shared.heading_company}</p>
					<Link className="block hover:text-primary" href="/contact">
						{COPY.shared.link_contact}
					</Link>
					<Link className="block hover:text-primary" href="/privacy">
						{COPY.shared.link_privacy}
					</Link>
					<Link className="block hover:text-primary" href="/terms">
						{COPY.shared.link_terms}
					</Link>
				</nav>
				<nav
					aria-label={COPY.shared.nav_account_aria}
					className="space-y-2 text-sm"
				>
					<p className="font-semibold">{COPY.shared.heading_account}</p>
					<Link className="block hover:text-primary" href="/login">
						{COPY.shared.link_signin}
					</Link>
					<Link
						className="block hover:text-primary"
						href="/dashboard"
						prefetch={false}
					>
						{COPY.shared.link_dashboard}
					</Link>
					<Link className="block hover:text-primary" href="/offline">
						{COPY.shared.link_offline}
					</Link>
				</nav>
			</div>
			<p className="border-t border-border py-4 text-center text-xs text-muted-foreground">
				{fill(COPY.shared.copyright_template, {
					year: new Date().getFullYear(),
				})}
				<span className="mt-1 block">
					{fill(COPY.shared.version_template, { version: APP_VERSION })}
					{buildRevision
						? fill(COPY.shared.build_template, {
								rev: buildRevision.slice(0, 7),
							})
						: ""}
				</span>
			</p>
		</footer>
	);
}
