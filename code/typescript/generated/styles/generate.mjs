#!/usr/bin/env node
/**
 * code/typescript/generated/styles/generate.mjs — design generator (build-time tooling only;
 * never imported by runtime code, never bundled).
 *
 * This is the web/CSS adapter for the language-agnostic design system in
 * configuration/design/:
 *   tokens/colors.toml       flat named colors (hex)
 *   tokens/typography.toml   font stacks per role
 *   tokens/scales.toml       unitless steps (spacing, radius, border, z)
 *   tokens/motion.toml       durations (ms) and easing curves
 *   tokens/shadows.toml      structured shadows referencing named colors
 *   themes/light|dark.toml   semantic roles as token references ({bg, fg} pairs)
 *   themes/accents.toml      selectable accents ({bg, fg} per theme)
 *   hooks/css.toml           this adapter's settings (rem per scale step)
 *
 * It validates the tokens structurally (known token references, required
 * roles, numeric ranges) and emits generated.css (semantic CSS variables
 * in the historical --background/--primary/... contract components
 * consume, plus @theme entries for fonts, spacing, radii, border widths,
 * z-index, durations and easings), generated-accents.ts and
 * generated-colors.ts into this directory. Other hooks (ratatui,
 * tailwind, typescript) will describe further adapters for the same
 * tokens; they are not implemented here.
 *
 * Adapter translations: scale steps become rem via hooks/css.toml
 * (rem_per_step, radius_rem_per_step); the Inter/Fraunces entries in the
 * font stacks become the next/font CSS variables app/layout.tsx injects
 * (--font-inter/--font-fraunces); structured shadows become CSS
 * box-shadows; a theme's border {color, alpha} becomes rgba(); and each
 * theme emits `color-scheme: only light|only dark` as before.
 *
 * Usage:
 *   node code/typescript/generated/styles/generate.mjs           write outputs
 *   node code/typescript/generated/styles/generate.mjs --check   exit 1 if outputs are stale
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { parse } from "smol-toml";

const here = path.dirname(fileURLToPath(import.meta.url));
const designDir = path.join(here, "..", "..", "..", "..", "configuration", "design");
const outDir = here;
const checkOnly = process.argv.includes("--check");

const errors = [];
const fail = (where, msg) => errors.push(`${where}: ${msg}`);
const isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v) => typeof v === "string" && v.trim() !== "";
const isNum = (v) => typeof v === "number" && Number.isFinite(v);

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const RGB =
	/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*(?:0|1|0?\.\d+)\s*)?\)$/;
const OKLCH =
	/^oklch\(\s*\d+(?:\.\d+)?%?\s+\d+(?:\.\d+)?\s+\d+(?:\.\d+)?\s*(?:\/\s*(?:0|1|0?\.\d+))?\s*\)$/;
const SLUG = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

// Canonical emission order for theme variables (the portable contract
// with components; unchanged from the historical hand-written blocks).
const COLOR_ROLES = [
	"background",
	"foreground",
	"card",
	"card-foreground",
	"muted",
	"muted-foreground",
	"primary",
	"primary-foreground",
	"accent",
	"accent-foreground",
	"border",
	"ring",
	"success",
	"warning",
	"destructive",
	"chart-1",
	"chart-2",
	"chart-3",
	"chart-4",
	"chart-5",
];
const PAIR_ROLES = ["page", "card", "muted", "primary", "accent"];
const THEME_KEYS = [...PAIR_ROLES, "border", "ring", "success", "warning", "destructive", "chart"];

function loadToml(rel) {
	const p = path.join(designDir, rel);
	try {
		return parse(readFileSync(p, "utf8"));
	} catch (e) {
		fail(rel, `cannot read/parse (${e.message})`);
		return null;
	}
}

/** Require obj to be a table with exactly the expected keys. */
function expectKeys(where, obj, expected) {
	if (!isObj(obj)) {
		fail(where, "expected a table");
		return false;
	}
	let ok = true;
	for (const k of Object.keys(obj)) {
		if (!expected.includes(k)) {
			fail(where, `unknown key "${k}"`);
			ok = false;
		}
	}
	for (const k of expected) {
		if (!(k in obj)) {
			fail(where, `missing key "${k}"`);
			ok = false;
		}
	}
	return ok;
}

function hexToRgb(value) {
	if (typeof value !== "string") return null;
	const m = /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/.exec(value);
	if (!m) return null;
	let h = m[1];
	if (h.length === 3) h = [...h].map((c) => c + c).join("");
	return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

const fmtRem = (v) => `${parseFloat(v.toFixed(4))}rem`;
const fmtPx = (n) => (n === 0 ? "0" : `${n}px`);
const fmtShadowAlpha = (a) => (a >= 1 ? "1" : a.toFixed(2));

// ---- Load sources -------------------------------------------------------

const colorsDoc = loadToml("tokens/colors.toml");
const typoDoc = loadToml("tokens/typography.toml");
const scalesDoc = loadToml("tokens/scales.toml");
const motionDoc = loadToml("tokens/motion.toml");
const shadowDoc = loadToml("tokens/shadows.toml");
const lightDoc = loadToml("themes/light.toml");
const darkDoc = loadToml("themes/dark.toml");
const accentsDoc = loadToml("themes/accents.toml");
const cssHookDoc = loadToml("hooks/css.toml");

// ---- tokens/colors.toml: flat named colors ------------------------------

let colors = null;
if (colorsDoc) {
	if (isObj(colorsDoc) && Object.keys(colorsDoc).length > 0) {
		colors = colorsDoc;
		for (const [name, value] of Object.entries(colors)) {
			if (!isStr(value) || !(HEX.test(value) || RGB.test(value) || OKLCH.test(value))) {
				fail(
					"tokens/colors.toml",
					`"${name}" is not a valid color: ${JSON.stringify(value)}`,
				);
			}
		}
	} else {
		fail("tokens/colors.toml", "expected a non-empty table of named colors");
	}
}

function resolveRef(where, name) {
	if (!isStr(name) || !colors || !(name in colors)) {
		fail(where, `references unknown color token ${JSON.stringify(name)}`);
		return null;
	}
	return colors[name];
}

function alphaRgba(where, name, alpha) {
	const value = resolveRef(where, name);
	if (value === null) return null;
	const rgb = hexToRgb(value);
	if (!rgb) {
		fail(where, `token "${name}" (${value}) cannot take an alpha; hex colors only`);
		return null;
	}
	return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

function expectPair(where, pair) {
	if (!expectKeys(where, pair, ["bg", "fg"])) return;
	resolveRef(`${where}.bg`, pair.bg);
	resolveRef(`${where}.fg`, pair.fg);
}

function expectAlpha(where, alpha) {
	if (!isNum(alpha) || alpha < 0 || alpha > 1) {
		fail(where, `alpha must be a number between 0 and 1, got ${JSON.stringify(alpha)}`);
	}
}

// ---- themes/light.toml + themes/dark.toml --------------------------------

const themes = {};
for (const [themeName, doc] of [["light", lightDoc], ["dark", darkDoc]]) {
	const where = `themes/${themeName}.toml`;
	if (!doc || !expectKeys(where, doc, THEME_KEYS)) continue;
	for (const role of PAIR_ROLES) expectPair(`${where} ${role}`, doc[role]);
	if (expectKeys(`${where} border`, doc.border, ["color", "alpha"])) {
		resolveRef(`${where} border.color`, doc.border.color);
		if (colors && doc.border.color in colors && !hexToRgb(colors[doc.border.color])) {
			fail(`${where} border.color`, `token "${doc.border.color}" cannot take an alpha; hex colors only`);
		}
		expectAlpha(`${where} border.alpha`, doc.border.alpha);
	}
	for (const role of ["ring", "success", "warning", "destructive"]) {
		resolveRef(`${where} ${role}`, doc[role]);
	}
	if (!Array.isArray(doc.chart) || doc.chart.length === 0) {
		fail(where, "chart must be a non-empty array of color tokens");
	} else {
		doc.chart.forEach((name, i) => {
			resolveRef(`${where} chart[${i}]`, name);
		});
	}
	themes[themeName] = doc;
}

// ---- themes/accents.toml --------------------------------------------------

let accents = null;
if (accentsDoc) {
	if (isObj(accentsDoc) && Object.keys(accentsDoc).length > 0) {
		accents = [];
		for (const [slug, a] of Object.entries(accentsDoc)) {
			const where = `themes/accents.toml [${slug}]`;
			if (!SLUG.test(slug)) fail(where, `accent name must be a slug like "grove", got "${slug}"`);
			if (!expectKeys(where, a, ["label", "light", "dark"])) continue;
			if (!isStr(a.label)) fail(where, "label must be a non-empty string");
			expectPair(`${where} light`, a.light);
			expectPair(`${where} dark`, a.dark);
			accents.push({ slug, label: a.label, light: a.light, dark: a.dark });
		}
		if (accents.length === 0) accents = null;
	} else {
		fail("themes/accents.toml", "expected a non-empty table of accents");
	}
}

// ---- tokens/typography.toml ----------------------------------------------

let typography = null;
if (typoDoc && expectKeys("tokens/typography.toml", typoDoc, ["font"])) {
	typography = typoDoc;
	if (expectKeys("tokens/typography.toml [font]", typoDoc.font, ["sans", "display"])) {
		for (const k of ["sans", "display"]) {
			const stack = typoDoc.font[k];
			if (!Array.isArray(stack) || stack.length === 0 || !stack.every(isStr)) {
				fail("tokens/typography.toml [font]", `"${k}" must be a non-empty array of font names`);
			}
		}
	}
}

// ---- tokens/scales.toml ----------------------------------------------------

let scales = null;
const SCALE_GROUPS = {
	spacing: ["xs", "sm", "md", "lg"],
	radius: ["base", "xl"],
	border: ["hairline", "strong"],
	z: ["base", "raised", "sticky", "dropdown", "overlay", "modal", "toast"],
};
if (
	scalesDoc &&
	expectKeys("tokens/scales.toml", scalesDoc, Object.keys(SCALE_GROUPS))
) {
	scales = scalesDoc;
	for (const [group, keys] of Object.entries(SCALE_GROUPS)) {
		const where = `tokens/scales.toml [${group}]`;
		if (!expectKeys(where, scalesDoc[group], keys)) continue;
		for (const k of keys) {
			const v = scalesDoc[group][k];
			if (!isNum(v) || v < 0 || (group === "z" && !Number.isInteger(v))) {
				fail(where, `"${k}" must be a non-negative ${group === "z" ? "integer" : "number"}, got ${JSON.stringify(v)}`);
			}
		}
	}
}

// ---- tokens/motion.toml -----------------------------------------------------

let motion = null;
if (motionDoc && expectKeys("tokens/motion.toml", motionDoc, ["duration", "easing"])) {
	motion = motionDoc;
	if (expectKeys("tokens/motion.toml [duration]", motionDoc.duration, ["instant", "fast", "normal", "slow"])) {
		for (const [k, v] of Object.entries(motionDoc.duration)) {
			if (!isNum(v) || v < 0) fail("tokens/motion.toml [duration]", `"${k}" must be a non-negative number of milliseconds`);
		}
	}
	if (expectKeys("tokens/motion.toml [easing]", motionDoc.easing, ["standard", "entrance", "exit"])) {
		for (const [k, v] of Object.entries(motionDoc.easing)) {
			if (!Array.isArray(v) || v.length !== 4 || !v.every(isNum)) {
				fail("tokens/motion.toml [easing]", `"${k}" must be four cubic-bezier numbers`);
			}
		}
	}
}

// ---- tokens/shadows.toml ------------------------------------------------------

let shadows = null;
if (shadowDoc && expectKeys("tokens/shadows.toml", shadowDoc, ["soft"])) {
	shadows = shadowDoc;
	if (expectKeys("tokens/shadows.toml [soft]", shadowDoc.soft, ["light", "dark"])) {
		for (const themeName of ["light", "dark"]) {
			const where = `tokens/shadows.toml [soft.${themeName}]`;
			const s = shadowDoc.soft[themeName];
			if (!expectKeys(where, s, ["x", "y", "blur", "spread", "color", "alpha"])) continue;
			for (const k of ["x", "y", "blur", "spread"]) {
				if (!isNum(s[k])) fail(where, `"${k}" must be a number, got ${JSON.stringify(s[k])}`);
			}
			resolveRef(`${where}.color`, s.color);
			if (colors && s.color in colors && !hexToRgb(colors[s.color])) {
				fail(`${where}.color`, `token "${s.color}" cannot take an alpha; hex colors only`);
			}
			expectAlpha(`${where}.alpha`, s.alpha);
		}
	}
}

// ---- hooks/css.toml -------------------------------------------------------------

let cssHook = null;
if (
	cssHookDoc &&
	expectKeys("hooks/css.toml", cssHookDoc, ["output", "rem_per_step", "radius_rem_per_step"])
) {
	cssHook = cssHookDoc;
	if (!isStr(cssHookDoc.output)) fail("hooks/css.toml", '"output" must be a non-empty string');
	for (const k of ["rem_per_step", "radius_rem_per_step"]) {
		if (!isNum(cssHookDoc[k]) || cssHookDoc[k] <= 0) {
			fail("hooks/css.toml", `"${k}" must be a positive number, got ${JSON.stringify(cssHookDoc[k])}`);
		}
	}
}

// ---- Emit ------------------------------------------------------------------------

if (errors.length > 0) {
	console.error(`design generator: ${errors.length} validation error(s):`);
	for (const e of errors) console.error(`  - ${e}`);
	process.exit(1);
}

const resolve = (name) => colors[name];

function themeVars(themeName) {
	const theme = themes[themeName];
	const v = (role, side) => resolve(theme[role][side]);
	const lines = [
		`  --background: ${v("page", "bg")};`,
		`  --foreground: ${v("page", "fg")};`,
		`  --card: ${v("card", "bg")};`,
		`  --card-foreground: ${v("card", "fg")};`,
		`  --muted: ${v("muted", "bg")};`,
		`  --muted-foreground: ${v("muted", "fg")};`,
		`  --primary: ${v("primary", "bg")};`,
		`  --primary-foreground: ${v("primary", "fg")};`,
		`  --accent: ${v("accent", "bg")};`,
		`  --accent-foreground: ${v("accent", "fg")};`,
		`  --border: ${alphaRgba(`themes/${themeName}.toml border`, theme.border.color, theme.border.alpha)};`,
		`  --ring: ${resolve(theme.ring)};`,
		`  --success: ${resolve(theme.success)};`,
		`  --warning: ${resolve(theme.warning)};`,
		`  --destructive: ${resolve(theme.destructive)};`,
		...theme.chart.map((name, i) => `  --chart-${i + 1}: ${resolve(name)};`),
	];
	// --radius is defined once on :root (identical in both themes) --
	// .dark inherits it, exactly as in the historical hand-written blocks.
	if (themeName === "light") {
		lines.push(`  --radius: ${fmtRem(scales.radius.base * cssHook.radius_rem_per_step)};`);
	}
	const s = shadows.soft[themeName];
	const rgb = hexToRgb(resolve(s.color));
	const shadow =
		`${fmtPx(s.x)} ${fmtPx(s.y)} ${fmtPx(s.blur)}` +
		(s.spread ? ` ${fmtPx(s.spread)}` : "") +
		` rgb(${rgb[0]} ${rgb[1]} ${rgb[2]} / ${fmtShadowAlpha(s.alpha)})`;
	lines.push(`  --shadow-soft: ${shadow};`);
	lines.push(`  color-scheme: only ${themeName};`);
	return lines;
}

function varBlock(selector, themeName) {
	return `${selector} {\n${themeVars(themeName).join("\n")}\n}`;
}

// Web adapter: the self-hosted Inter/Fraunces faces are loaded via
// next/font in app/layout.tsx, which injects these variables.
const fontStack = (families) =>
	families
		.map((f) => (f === "Inter" ? "var(--font-inter)" : f === "Fraunces" ? "var(--font-fraunces)" : f))
		.join(", ");

const themeFontBlock = [
	"@theme {",
	`  --font-sans: ${fontStack(typography.font.sans)};`,
	`  --font-display: ${fontStack(typography.font.display)};`,
	...Object.entries(scales.radius).map(
		([k, step]) => `  --radius-${k}: ${fmtRem(step * cssHook.radius_rem_per_step)};`,
	),
	...Object.entries(scales.spacing).map(
		([k, step]) => `  --spacing-${k}: ${fmtRem(step * cssHook.rem_per_step)};`,
	),
	...Object.entries(scales.border).map(([k, n]) => `  --border-width-${k}: ${n}px;`),
	...Object.entries(scales.z).map(([k, n]) => `  --z-${k}: ${n};`),
	...Object.entries(motion.duration).map(([k, ms]) => `  --duration-${k}: ${ms}ms;`),
	...Object.entries(motion.easing).map(
		([k, pts]) => `  --ease-${k}: cubic-bezier(${pts.join(", ")});`,
	),
	"}",
].join("\n");

const themeInlineBlock = [
	"@theme inline {",
	...COLOR_ROLES.map((r) => `  --color-${r}: var(--${r});`),
	"  --shadow-soft: var(--shadow-soft);",
	"}",
].join("\n");

const accentBlocks = accents.flatMap((a) => [
	`[data-accent="${a.slug}"] {\n  --primary: ${resolve(a.light.bg)};\n  --ring: ${resolve(a.light.bg)};\n}`,
	`.dark [data-accent="${a.slug}"] {\n  --primary: ${resolve(a.dark.bg)};\n  --ring: ${resolve(a.dark.bg)};\n}`,
]);

const HEADER =
	"/* @generated by code/typescript/generated/styles/generate.mjs from configuration/design (tokens/*.toml, themes/*.toml, hooks/css.toml) -- do not edit by hand. */";

const css = [
	HEADER,
	"",
	themeFontBlock,
	"",
	themeInlineBlock,
	"",
	varBlock(":root", "light"),
	"",
	varBlock(".dark", "dark"),
	"",
	accentBlocks.join("\n\n"),
	"",
].join("\n");

const accentsTs = [
	HEADER,
	"",
	"export const ACCENTS = [",
	...accents.map(
		(a) =>
			`\t{ slug: ${JSON.stringify(a.slug)}, label: ${JSON.stringify(a.label)}, hex: ${JSON.stringify(resolve(a.light.bg))} },`,
	),
	"] as const;",
	"",
	"export type Accent = (typeof ACCENTS)[number];",
	"",
].join("\n");

const colorsTs = [
	HEADER,
	"",
	"/** Theme background colors (browser chrome / theme-color meta). */",
	"export const THEME_BACKGROUNDS = {",
	`\tlight: ${JSON.stringify(resolve(themes.light.page.bg))},`,
	`\tdark: ${JSON.stringify(resolve(themes.dark.page.bg))},`,
	"} as const;",
	"",
].join("\n");

const outputs = [
	["generated.css", css],
	["generated-accents.ts", accentsTs],
	["generated-colors.ts", colorsTs],
];

if (checkOnly) {
	let stale = false;
	for (const [name, text] of outputs) {
		const p = path.join(outDir, name);
		const current = existsSync(p) ? readFileSync(p, "utf8") : null;
		if (current !== text) {
			console.error(`design: ${name} is stale or missing`);
			stale = true;
		}
	}
	if (stale) {
		console.error("design: run: node code/typescript/generated/styles/generate.mjs");
		process.exit(1);
	}
	console.log("design: generated files are fresh");
	process.exit(0);
}

for (const [name, text] of outputs) writeFileSync(path.join(outDir, name), text);
console.log(
	`design: wrote generated.css, generated-accents.ts, generated-colors.ts (${Object.keys(colors).length} colors, ${accents.length} accents)`,
);
