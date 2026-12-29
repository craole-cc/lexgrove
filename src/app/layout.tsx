import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { StoreProvider } from "@/lib/store";
import { Toaster } from "sonner";
import { CommandPalette } from "@/components/command-palette";
import { Chrome } from "@/components/chrome";
import { SwRegister } from "@/components/sw-register";

// Self-hosted variable fonts (latin subsets, OFL-licensed) so production builds
// never need network access to Google Fonts — required for hermetic Nix builds.
const fraunces = localFont({
  src: [{ path: "../assets/fonts/fraunces-latin.woff2", weight: "100 900", style: "normal" }],
  variable: "--font-fraunces",
  display: "swap",
});
const inter = localFont({
  src: [{ path: "../assets/fonts/inter-latin.woff2", weight: "100 900", style: "normal" }],
  variable: "--font-inter",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://phrasecraft.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "PhraseCraft — Learn real English phrasal verbs & vocabulary", template: "%s · PhraseCraft" },
  description: "Learn phrasal verbs, idioms and core vocabulary with spaced repetition, short study sessions, games and an AI coach. Built for A1–C1 learners.",
  keywords: ["English vocabulary", "phrasal verbs", "spaced repetition", "FSRS", "IELTS", "learn English"],
  authors: [{ name: "PhraseCraft" }],
  openGraph: {
    title: "PhraseCraft — Real English, remembered for life",
    description: "Short sessions. Spaced repetition. Natural phrasal verbs and vocabulary from A1 to C1.",
    url: siteUrl,
    siteName: "PhraseCraft",
    type: "website",
    locale: "en_US",
  },
  twitter: { card: "summary_large_image", title: "PhraseCraft", description: "Learn phrasal verbs and vocabulary with spaced repetition." },
  robots: { index: true, follow: true },
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf6ef" },
    { media: "(prefers-color-scheme: dark)", color: "#161310" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${fraunces.variable} ${inter.variable}`} suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[200] focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">
          Skip to main content
        </a>
        <StoreProvider>
          <Chrome>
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
