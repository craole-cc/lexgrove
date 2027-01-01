import { ACCENTS } from "../../generated/styles/generated-accents";

export { ACCENTS };
export type { Accent } from "../../generated/styles/generated-accents";

/**
 * Runtime half of the styles domain: applies theme + accent to <html>.
 * The store owns settings state and delegates application here.
 *
 * Accent application mirrors the historical behavior exactly:
 * - Grove Green: no override -- the mode-aware theme palettes apply
 *   (--primary differs per light/dark).
 * - Other known accents: [data-accent="<slug>"] CSS blocks generated
 *   from assets/styles (see generated.css).
 * - Unknown hex (e.g. a future accent): inline --primary/--ring vars.
 */
export const GROVE_ACCENT =
	ACCENTS.find((a) => a.slug === "grove-green")?.hex ?? ACCENTS[0].hex;

export function applyThemeMode(theme: "light" | "dark" | "system"): void {
	const root = document.documentElement;
	const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
	const dark = theme === "dark" || (theme === "system" && prefersDark);
	root.classList.toggle("dark", dark);
	root.style.colorScheme = dark ? "only dark" : "only light";
}

export function applyAccent(hex: string): void {
	const root = document.documentElement;
	root.style.removeProperty("--primary");
	root.style.removeProperty("--ring");
	const match =
		ACCENTS.find((a) => a.hex === hex) ??
		ACCENTS.find((a) => a.hex.toLowerCase() === hex.toLowerCase());
	if (!match) {
		root.style.setProperty("--primary", hex);
		root.style.setProperty("--ring", hex);
		return;
	}
	if (match.slug === "grove-green") {
		delete root.dataset.accent;
		return;
	}
	root.dataset.accent = match.slug;
}
