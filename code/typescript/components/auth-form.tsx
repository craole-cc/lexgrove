"use client";
import { Mail, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/typescript/components/ui/button";
import { Input, Label } from "@/typescript/components/ui/controls";
import { useStore } from "@/typescript/lib/store";
import { COPY, fill } from "@/typescript/lib/content/copy";
import {
	getSupabaseBrowser,
	isSupabaseConfigured,
} from "@/typescript/lib/supabase";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
	const search = useSearchParams();
	const next = search.get("next") ?? "/dashboard";
	const { signInDemo, profile } = useStore();
	const [name, setName] = useState("");
	const [email, setEmail] = useState("");
	const [busy, setBusy] = useState(false);
	const supabaseReady = isSupabaseConfigured();

	// Use refs for values that are read in the effect but shouldn't trigger re-runs.
	// The effect should only run when supabaseReady changes (on mount or when config becomes available).
	const profileRef = useRef(profile);
	profileRef.current = profile;
	const signInDemoRef = useRef(signInDemo);
	signInDemoRef.current = signInDemo;
	const nextRef = useRef(next);
	nextRef.current = next;

	useEffect(() => {
		if (!supabaseReady) return;
		const supabase = getSupabaseBrowser();
		if (!supabase) return;
		supabase.auth.getSession().then(({ data }) => {
			const user = data.session?.user;
			if (user?.email && !profileRef.current) {
				signInDemoRef.current(
					user.user_metadata?.full_name ?? user.email.split("@")[0],
					user.email,
				);
				window.location.replace(
					nextRef.current.startsWith("/") && !nextRef.current.startsWith("//")
						? nextRef.current
						: "/dashboard",
				);
			}
		});
	}, [supabaseReady]);

	async function finishDemo(
		displayName: string,
		mail: string,
		role: "user" | "admin" = "user",
	) {
		signInDemo(displayName || mail.split("@")[0], mail, role);
		if (role === "admin") {
			// biome-ignore lint/suspicious/noDocumentCookie: Demo admin cookie setup requires synchronous cookie API; Cookie Store API not widely supported
			document.cookie =
				"lg-session=admin; path=/; max-age=2592000; samesite=lax";
			// biome-ignore lint/suspicious/noDocumentCookie: Demo admin cookie setup requires synchronous cookie API; Cookie Store API not widely supported
			document.cookie = "lg-role=admin; path=/; max-age=2592000; samesite=lax";
		}
		toast.success(
			role === "admin"
				? COPY.auth.welcome_admin
				: fill(
						mode === "signup" ? COPY.auth.welcome_new : COPY.auth.welcome_back,
						{
							name: displayName || mail.split("@")[0],
						},
					),
		);
		// Hard navigation: a pre-sign-in prefetch of the target may have cached the
		// middleware redirect to /login; a fresh document load cannot reuse it.
		window.location.assign(
			next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard",
		);
	}

	async function magicLink(e: React.FormEvent) {
		e.preventDefault();
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
			toast.error(COPY.auth.invalid_email);
			return;
		}
		setBusy(true);
		try {
			if (supabaseReady) {
				const supabase = getSupabaseBrowser();
				if (!supabase) return;
				const { error } = await supabase.auth.signInWithOtp({
					email,
					options: {
						emailRedirectTo: `${window.location.origin}/login?next=${encodeURIComponent(next)}`,
					},
				});
				if (error) throw error;
				toast.success(COPY.auth.magic_sent);
			} else {
				await finishDemo(name, email);
			}
		} catch (err) {
			toast.error(
				err instanceof Error ? err.message : COPY.auth.sign_in_failed,
			);
		} finally {
			setBusy(false);
		}
	}

	async function google() {
		setBusy(true);
		try {
			if (supabaseReady) {
				const supabase = getSupabaseBrowser();
				if (!supabase) return;
				const { error } = await supabase.auth.signInWithOAuth({
					provider: "google",
					options: {
						redirectTo: `${window.location.origin}/login?next=${encodeURIComponent(next)}`,
					},
				});
				if (error) throw error;
				return;
			}
			await finishDemo(name || "Google Learner", email || "learner@gmail.com");
		} catch (err) {
			toast.error(err instanceof Error ? err.message : COPY.auth.google_failed);
		} finally {
			setBusy(false);
		}
	}

	return (
		<div className="mx-auto w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)] sm:p-8">
			<h1 className="font-display text-3xl font-semibold">
				{mode === "signup" ? COPY.auth.title_signup : COPY.auth.title_login}
			</h1>
			<p className="mt-2 text-sm text-muted-foreground">
				{mode === "signup" ? COPY.auth.sub_signup : COPY.auth.sub_login}
			</p>
			{!supabaseReady ? (
				<p
					role="status"
					className="mt-4 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2.5 text-xs leading-relaxed"
				>
					<strong>{COPY.auth.demo_bold}</strong> {COPY.auth.demo_before}{" "}
					<code>{COPY.auth.demo_code}</code> {COPY.auth.demo_after}
				</p>
			) : null}
			<form onSubmit={magicLink} className="mt-5 space-y-4" noValidate>
				{mode === "signup" ? (
					<div>
						<Label htmlFor="auth-name">{COPY.auth.name_label}</Label>
						<Input
							id="auth-name"
							value={name}
							onChange={(e) => setName(e.target.value)}
							autoComplete="name"
							placeholder={COPY.auth.name_placeholder}
						/>
					</div>
				) : null}
				<div>
					<Label htmlFor="auth-email">{COPY.auth.email_label}</Label>
					<Input
						id="auth-email"
						type="email"
						value={email}
						onChange={(e) => setEmail(e.target.value)}
						autoComplete="email"
						placeholder={COPY.auth.email_placeholder}
						required
					/>
				</div>
				<Button type="submit" className="w-full" disabled={busy}>
					<Mail aria-hidden />
					{busy
						? COPY.auth.working
						: supabaseReady
							? COPY.auth.magic_cta
							: mode === "signup"
								? COPY.auth.signup_cta
								: COPY.auth.signin_cta}
				</Button>
			</form>
			<div
				className="my-4 flex items-center gap-3 text-xs text-muted-foreground"
				aria-hidden
			>
				<span className="h-px flex-1 bg-border" />
				{COPY.auth.or_divider}
				<span className="h-px flex-1 bg-border" />
			</div>
			<Button
				type="button"
				variant="outline"
				className="w-full"
				onClick={google}
				disabled={busy}
			>
				<svg aria-hidden viewBox="0 0 24 24" className="size-4">
					<path
						fill="#4285F4"
						d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.3h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"
					/>
					<path
						fill="#34A853"
						d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-3c-1 .7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.3v3.1A12 12 0 0 0 12 24z"
					/>
					<path
						fill="#FBBC05"
						d="M5.4 14.4A7.2 7.2 0 0 1 5 12c0-.8.1-1.6.4-2.4V6.5H1.3a12 12 0 0 0 0 11l4.1-3.1z"
					/>
					<path
						fill="#EA4335"
						d="M12 4.7c1.8 0 3 .8 3.7 1.4l2.7-2.6A11.9 11.9 0 0 0 12 0a12 12 0 0 0-10.7 6.5l4.1 3.1C6.3 6.8 8.9 4.7 12 4.7z"
					/>
				</svg>
				{COPY.auth.google_cta}
			</Button>
			<Button
				type="button"
				variant="ghost"
				className="mt-2 w-full text-muted-foreground"
				onClick={() => finishDemo("Demo Admin", "admin@lexgrove.demo", "admin")}
				disabled={busy}
			>
				<ShieldCheck aria-hidden /> {COPY.auth.demo_admin_cta}
			</Button>
			<p className="mt-4 text-center text-sm text-muted-foreground">
				{mode === "signup" ? (
					<>
						{COPY.auth.have_account}{" "}
						<Link
							className="font-semibold text-primary hover:underline"
							href="/login"
						>
							{COPY.auth.signin_link}
						</Link>
					</>
				) : (
					<>
						{COPY.auth.new_here}{" "}
						<Link
							className="font-semibold text-primary hover:underline"
							href="/signup"
						>
							{COPY.auth.signup_link}
						</Link>
					</>
				)}
			</p>
			<p className="mt-3 text-center text-xs text-muted-foreground">
				{COPY.auth.terms_before}{" "}
				<Link className="underline" href="/terms">
					{COPY.auth.terms_link}
				</Link>{" "}
				{COPY.auth.terms_and}{" "}
				<Link className="underline" href="/privacy">
					{COPY.auth.privacy_link}
				</Link>
				{COPY.auth.terms_after}
			</p>
		</div>
	);
}
