#!/usr/bin/env node
/**
 * code/typescript/next/generated/styles/generate.mjs — styles generator (build-time tooling only;
 * never imported by runtime code, never bundled).
 *
 * Reads the language-agnostic tokens in styles/tokens/*.toml plus the
 * web-specific mappings in styles/web/*.toml, validates them
 * structurally (color formats, required roles per theme, primitive
 * references, duplicates), and emits code/typescript/next/generated/styles/generated.css,
 * generated-accents.ts and generated-colors.ts.
 *
 * Usage:
 *   node code/typescript/next/generated/styles/generate.mjs           write generated.css
 *   node code/typescript/next/generated/styles/generate.mjs --check   exit 1 if generated.css is stale
 *
 * The generated CSS custom-property names (--background, --primary, ...)
 * are the portable contract with components; this script is disposable
 * implementation behind that interface.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { parse } from "smol-toml";

const here = path.dirname(fileURLToPath(import.meta.url));
const stylesDir = path.join(here, "..", "..", "..", "..", "..", "styles");
const outDir = here;
const checkOnly = process.argv.includes("--check");

const errors = [];
const fail = (where, msg) => errors.push(`${where}: ${msg}`);
const isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v) => typeof v === "string" && v.trim() !== "";

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const RGB =
	/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*(?:0|1|0?\.\d+)\s*)?\)$/;
const OKLCH =
	/^oklch\(\s*\d+(?:\.\d+)?%?\s+\d+(?:\.\d+)?\s+\d+(?:\.\d+)?\s*(?:\/\s*(?:0|1|0?\.\d+))?\s*\)$/;
const LENGTH = /^\d+(?:\.\d+)?(?:rem|px|em)$/;
const SLUG = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

// Canonical emission order for theme variables (matches the historical
// hand-written blocks in globals.css byte-for-byte).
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

function loadToml(rel) {
	const p = path.join(stylesDir, rel);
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

// ---- Load sources -------------------------------------------------------

const colorsDoc = loadToml("tokens/colors.toml");
const typoDoc = loadToml("tokens/type.toml");
const spacingDoc = loadToml("tokens/spacing.toml");
const shadowDoc = loadToml("web/shadows.toml");

// ---- tokens/colors.toml: primitives --------------------------------------

let primitives = null;
if (colorsDoc) {
	if (
		expectKeys("colors.toml", colorsDoc, ["primitives", "light", "dark", "accent"]) &&
		isObj(colorsDoc.primitives)
	) {
		primitives = colorsDoc.primitives;
		for (const [name, value] of Object.entries(primitives)) {
			if (!isStr(value) || !(HEX.test(value) || RGB.test(value) || OKLCH.test(value))) {
				fail(
					"colors.toml [primitives]",
					`"${name}" is not a valid color: ${JSON.stringify(value)}`,
				);
			}
		}
		if (Object.keys(primitives).length === 0) {
			fail("colors.toml [primitives]", "no primitives defined");
			primitives = null;
		}
	}
}

// ---- tokens/colors.toml: semantic roles ----------------------------------

let semantic = null;
if (colorsDoc && primitives) {
	if (isObj(colorsDoc.light) && isObj(colorsDoc.dark)) {
		semantic = {};
		for (const themeName of ["light", "dark"]) {
			const theme = colorsDoc[themeName];
			const where = `colors.toml [${themeName}]`;
			if (!expectKeys(where, theme, [...COLOR_ROLES, "color-scheme"])) continue;
			for (const role of COLOR_ROLES) {
				const ref = theme[role];
				if (!isStr(ref) || !(ref in primitives)) {
					fail(
						where,
						`role "${role}" references unknown primitive ${JSON.stringify(ref)}`,
					);
				}
			}
			const wantedScheme = themeName === "light" ? "only light" : "only dark";
			if (theme["color-scheme"] !== wantedScheme) {
				fail(
					where,
					`color-scheme must be "${wantedScheme}", got ${JSON.stringify(theme["color-scheme"])}`,
				);
			}
			semantic[themeName] = theme;
		}
		if (Object.keys(semantic).length !== 2) semantic = null;
	}
}

// ---- tokens/colors.toml: accents -----------------------------------------

let accents = null;
if (colorsDoc) {
	if (Array.isArray(colorsDoc.accent)) {
		accents = colorsDoc.accent;
		if (accents.length === 0) {
			fail("colors.toml", "no accents defined");
			accents = null;
		} else {
			const seen = new Set();
			accents.forEach((a, i) => {
				const where = `colors.toml accent[${i}]`;
				if (!expectKeys(where, a, ["name", "label", "primary"])) return;
				if (!isStr(a.name) || !SLUG.test(a.name)) {
					fail(
						where,
						`name must be a slug like "grove-green", got ${JSON.stringify(a.name)}`,
					);
				} else if (seen.has(a.name)) {
					fail(where, `duplicate accent name "${a.name}"`);
				} else {
					seen.add(a.name);
				}
				if (!isStr(a.label)) fail(where, "label must be a non-empty string");
				if (!isStr(a.primary) || !(HEX.test(a.primary) || RGB.test(a.primary) || OKLCH.test(a.primary))) {
					fail(
						where,
						`primary must be a color (hex, rgb()/rgba() or oklch()), got ${JSON.stringify(a.primary)}`,
					);
				}
			});
		}
	}
}

// ---- tokens/type.toml ----------------------------------------------------

let typography = null;
if (typoDoc && expectKeys("type.toml", typoDoc, ["fonts"])) {
	typography = typoDoc;
	if (expectKeys("type.toml [fonts]", typoDoc.fonts, ["sans", "display"])) {
		for (const k of ["sans", "display"]) {
			if (!isStr(typoDoc.fonts[k]))
				fail("type.toml [fonts]", `"${k}" must be a non-empty string`);
		}
	}
}

// ---- tokens/spacing.toml ---------------------------------------------------

let spacing = null;
if (spacingDoc && expectKeys("spacing.toml", spacingDoc, ["spacing", "radii"])) {
	spacing = spacingDoc;
	if (
		expectKeys("spacing.toml [spacing]", spacingDoc.spacing, [
			"xs",
			"sm",
			"md",
			"lg",
		])
	) {
		for (const k of ["xs", "sm", "md", "lg"]) {
			if (!isStr(spacingDoc.spacing[k]) || !LENGTH.test(spacingDoc.spacing[k])) {
				fail(
					"spacing.toml [spacing]",
					`"${k}" must be a CSS length like "0.5rem", got ${JSON.stringify(spacingDoc.spacing[k])}`,
				);
			}
		}
	}
	if (expectKeys("spacing.toml [radii]", spacingDoc.radii, ["base", "xl"])) {
		for (const k of ["base", "xl"]) {
			if (!isStr(spacingDoc.radii[k]) || !LENGTH.test(spacingDoc.radii[k])) {
				fail(
					"spacing.toml [radii]",
					`"${k}" must be a CSS length like "0.9rem", got ${JSON.stringify(spacingDoc.radii[k])}`,
				);
			}
		}
	}
}

// ---- web/shadows.toml ----------------------------------------------------

let shadows = null;
if (
	shadowDoc &&
	expectKeys("web/shadows.toml", shadowDoc, ["shadows"]) &&
	isObj(shadowDoc.shadows)
) {
	shadows = shadowDoc;
	if (expectKeys("web/shadows.toml [shadows]", shadowDoc.shadows, ["soft"])) {
		if (
			expectKeys("web/shadows.toml [shadows.soft]", shadowDoc.shadows.soft, [
				"light",
				"dark",
			])
		) {
			for (const k of ["light", "dark"]) {
				if (!isStr(shadowDoc.shadows.soft[k])) {
					fail(
						"web/shadows.toml [shadows.soft]",
						`"${k}" must be a non-empty string`,
					);
				}
			}
		}
	}
}

// ---- Emit ----------------------------------------------------------------

if (errors.length > 0) {
	console.error(`styles generator: ${errors.length} validation error(s):`);
	for (const e of errors) console.error(`  - ${e}`);
	process.exit(1);
}

function varBlock(selector, themeKey) {
	const theme = semantic[themeKey];
	const lines = COLOR_ROLES.map((r) => `  --${r}: ${primitives[theme[r]]};`);
	// --radius is defined once on :root (identical in both themes) --
	// .dark inherits it, exactly as in the historical hand-written blocks.
	if (themeKey === "light") lines.push(`  --radius: ${spacing.radii.base};`);
	lines.push(`  --shadow-soft: ${shadows.shadows.soft[themeKey]};`);
	lines.push(`  color-scheme: ${theme["color-scheme"]};`);
	return `${selector} {\n${lines.join("\n")}\n}`;
}

const themeFontBlock = [
	"@theme {",
	`  --font-sans: ${typography.fonts.sans};`,
	`  --font-display: ${typography.fonts.display};`,
	`  --radius-xl: ${spacing.radii.xl};`,
	`  --spacing-xs: ${spacing.spacing.xs};`,
	`  --spacing-sm: ${spacing.spacing.sm};`,
	`  --spacing-md: ${spacing.spacing.md};`,
	`  --spacing-lg: ${spacing.spacing.lg};`,
	"}",
].join("\n");

const themeInlineBlock = [
	"@theme inline {",
	...COLOR_ROLES.map((r) => `  --color-${r}: var(--${r});`),
	"  --shadow-soft: var(--shadow-soft);",
	"}",
].join("\n");

const accentBlocks = accents.map(
	(a) =>
		`[data-accent="${a.name}"] {\n  --primary: ${a.primary};\n  --ring: ${a.primary};\n}`,
);

const HEADER =
	"/* @generated by code/typescript/next/generated/styles/generate.mjs from styles/tokens/*.toml + styles/web/*.toml -- do not edit by hand. */";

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
			`\t{ slug: ${JSON.stringify(a.name)}, label: ${JSON.stringify(a.label)}, hex: ${JSON.stringify(a.primary)} },`,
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
	`\tlight: ${JSON.stringify(primitives[semantic.light.background])},`,
	`\tdark: ${JSON.stringify(primitives[semantic.dark.background])},`,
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
			console.error(`styles: ${name} is stale or missing`);
			stale = true;
		}
	}
	if (stale) {
		console.error("styles: run: node code/typescript/next/generated/styles/generate.mjs");
		process.exit(1);
	}
	console.log("styles: generated files are fresh");
	process.exit(0);
}

for (const [name, text] of outputs) writeFileSync(path.join(outDir, name), text);
console.log(
	`styles: wrote generated.css, generated-accents.ts, generated-colors.ts (${Object.keys(primitives).length} primitives, ${accents.length} accents)`,
);
