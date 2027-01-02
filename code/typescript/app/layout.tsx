import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Toaster } from "sonner";
import { Chrome } from "@/typescript/components/chrome";
import { CommandPalette } from "@/typescript/components/command-palette";
import { SwRegister } from "@/typescript/components/sw-register";
import { shortRevision } from "@/typescript/lib/build-info";
import { StoreProvider } from "@/typescript/lib/store";
import { THEME_BACKGROUNDS } from "@/typescript/generated/styles/generated-colors";
import { COPY } from "@/typescript/lib/content/copy";

// Self-hosted variable fonts (latin subsets, OFL-licensed) so production builds
// never need network access to Google Fonts — required for hermetic Nix builds.
const fraunces = localFont({
	src: [
		{
			path: "../../../design/assets/fonts/fraunces-latin.woff2",
			weight: "100 900",
			style: "normal",
		},
	],
	variable: "--font-fraunces",
	display: "swap",
});
const inter = localFont({
	src: [
		{
			path: "../../../design/assets/fonts/inter-latin.woff2",
			weight: "100 900",
			style: "normal",
		},
	],
	variable: "--font-inter",
	display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
	metadataBase: new URL(siteUrl),
	title: {
		default: COPY.layout.title_default,
		template: COPY.layout.title_template,
	},
	description: COPY.layout.description,
	keywords: [...COPY.layout.keywords],
	authors: [{ name: COPY.layout.brand_name }],
	openGraph: {
		title: COPY.layout.title_default,
		description: COPY.layout.og_description,
		url: siteUrl,
		siteName: COPY.layout.brand_name,
		type: "website",
		locale: "en_US",
	},
	twitter: {
		card: "summary_large_image",
		title: COPY.layout.brand_name,
		description: COPY.layout.twitter_description,
	},
	robots: { index: true, follow: true },
	manifest: "/manifest.webmanifest",
	icons: { icon: "/icon.svg", apple: "/icon.svg" },
	// Lexgrove ships its own light/dark themes (viewport themeColor below and
	// the :root/.dark tokens in globals.css). This is Dark Reader's official
	// opt-out meta: without it, the extension layers its own colour filter on
	// top of our dark palette, corrupting colours (blue links, muddy cast).
	// content must be non-empty: Next drops meta tags with empty content,
	// which left the lock tag absent from served HTML (hydration errors
	// from data-darkreader-inline-* attributes on Lucide icons).
	// The <html data-darkreader-ignore> in RootLayout is the matching
	// switch that some Dark Reader builds check instead of the meta.
	other: {
		"darkreader-lock": "true",
	},
};

export const viewport: Viewport = {
	colorScheme: "light dark",
	themeColor: [
		{ media: "(prefers-color-scheme: light)", color: THEME_BACKGROUNDS.light },
		{ media: "(prefers-color-scheme: dark)", color: THEME_BACKGROUNDS.dark },
	],
	width: "device-width",
	initialScale: 1,
};

/**
 * Checkout revision for the footer build tag. Env wins (flake.nix sets
 * NEXT_PUBLIC_GIT_REV from shortRev/rev; the Nix source tree has no .git);
 * local dev falls back to reading .git/HEAD from the running checkout.
 */
function checkoutRevision(): string {
	const fromEnv = shortRevision(process.env.NEXT_PUBLIC_GIT_REV);
	if (fromEnv) return fromEnv;
	try {
		const gitDir = join(process.cwd(), ".git");
		const head = readFileSync(join(gitDir, "HEAD"), "utf8").trim();
		const sha = head.startsWith("ref:")
			? readFileSync(join(gitDir, head.slice(5).trim()), "utf8").trim()
			: head;
		return shortRevision(sha);
	} catch {
		return "";
	}
}

export default function RootLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	const buildRevision = checkoutRevision();
	return (
		<html
			lang="en"
			className={`${fraunces.variable} ${inter.variable} darkreader-ignore`}
			suppressHydrationWarning
			data-darkreader-ignore=""
		>
			<body className="min-h-screen bg-background text-foreground">
				<a
					href="#main"
					className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-200 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
				>
					{COPY.layout.skip_link}
				</a>
				<StoreProvider>
					<Chrome buildRevision={buildRevision}>
						<div id="main">{children}</div>
					</Chrome>
					<CommandPalette />
					<SwRegister />
				</StoreProvider>
				<Toaster richColors position="top-center" />
			</body>
		</html>
	);
}
