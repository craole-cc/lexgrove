#!/usr/bin/env node
/**
 * src/next/generated/styles/generate.mjs — styles generator (build-time tooling only;
 * never imported by runtime code, never bundled).
 *
 * Reads the hand-authored sources in assets/styles/*.toml, validates them
 * structurally (color formats, required roles per theme, primitive
 * references, duplicates), and emits src/next/generated/styles/generated.css,
 * generated-accents.ts and generated-colors.ts.
 *
 * Usage:
 *   node src/next/generated/styles/generate.mjs           write generated.css
 *   node src/next/generated/styles/generate.mjs --check   exit 1 if generated.css is stale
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
const stylesDir = path.join(here, "..", "..", "..", "..", "assets", "styles");
const outDir = here;
const checkOnly = process.argv.includes("--check");

const errors = [];
const fail = (where, msg) => errors.push(`${where}: ${msg}`);
const isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v) => typeof v === "string" && v.trim() !== "";

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const RGB =
	/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*(?:0|1|0?\.\d+)\s*)?\)$/;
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

const primDoc = loadToml("color/primitives.toml");
const semDoc = loadToml("color/semantic.toml");
const accDoc = loadToml("color/accents.toml");
const typoDoc = loadToml("typography.toml");
const effDoc = loadToml("effects.toml");

// ---- color/primitives.toml ----------------------------------------------

let primitives = null;
if (primDoc) {
	if (
		expectKeys("primitives.toml", primDoc, ["primitives"]) &&
		isObj(primDoc.primitives)
	) {
		primitives = primDoc.primitives;
		for (const [name, value] of Object.entries(primitives)) {
			if (!isStr(value) || !(HEX.test(value) || RGB.test(value))) {
				fail(
					"primitives.toml",
					`"${name}" is not a valid color: ${JSON.stringify(value)}`,
				);
			}
		}
		if (Object.keys(primitives).length === 0) {
			fail("primitives.toml", "no primitives defined");
			primitives = null;
		}
	}
}

// ---- color/semantic.toml -------------------------------------------------

let semantic = null;
if (semDoc && primitives) {
	if (expectKeys("semantic.toml", semDoc, ["light", "dark"])) {
		semantic = {};
		for (const themeName of ["light", "dark"]) {
			const theme = semDoc[themeName];
			const where = `semantic.toml [${themeName}]`;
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

// ---- color/accents.toml --------------------------------------------------

let accents = null;
if (accDoc) {
	if (
		expectKeys("accents.toml", accDoc, ["accent"]) &&
		Array.isArray(accDoc.accent)
	) {
		accents = accDoc.accent;
		if (accents.length === 0) {
			fail("accents.toml", "no accents defined");
			accents = null;
		} else {
			const seen = new Set();
			accents.forEach((a, i) => {
				const where = `accents.toml accent[${i}]`;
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
				if (!isStr(a.primary) || !HEX.test(a.primary)) {
					fail(
						where,
						`primary must be a hex color, got ${JSON.stringify(a.primary)}`,
					);
				}
			});
		}
	}
}

// ---- typography.toml -----------------------------------------------------

let typography = null;
if (typoDoc && expectKeys("typography.toml", typoDoc, ["fonts", "radii"])) {
	typography = typoDoc;
	if (
		expectKeys("typography.toml [fonts]", typoDoc.fonts, ["sans", "display"])
	) {
		for (const k of ["sans", "display"]) {
			if (!isStr(typoDoc.fonts[k]))
				fail("typography.toml [fonts]", `"${k}" must be a non-empty string`);
		}
	}
	if (expectKeys("typography.toml [radii]", typoDoc.radii, ["base", "xl"])) {
		for (const k of ["base", "xl"]) {
			if (!isStr(typoDoc.radii[k]) || !LENGTH.test(typoDoc.radii[k])) {
				fail(
					"typography.toml [radii]",
					`"${k}" must be a CSS length like "0.9rem", got ${JSON.stringify(typoDoc.radii[k])}`,
				);
			}
		}
	}
}

// ---- effects.toml --------------------------------------------------------

let effects = null;
if (
	effDoc &&
	expectKeys("effects.toml", effDoc, ["shadows"]) &&
	isObj(effDoc.shadows)
) {
	effects = effDoc;
	if (expectKeys("effects.toml [shadows]", effDoc.shadows, ["soft"])) {
		if (
			expectKeys("effects.toml [shadows.soft]", effDoc.shadows.soft, [
				"light",
				"dark",
			])
		) {
			for (const k of ["light", "dark"]) {
				if (!isStr(effDoc.shadows.soft[k])) {
					fail(
						"effects.toml [shadows.soft]",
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
	if (themeKey === "light") lines.push(`  --radius: ${typography.radii.base};`);
	lines.push(`  --shadow-soft: ${effects.shadows.soft[themeKey]};`);
	lines.push(`  color-scheme: ${theme["color-scheme"]};`);
	return `${selector} {\n${lines.join("\n")}\n}`;
}

const themeFontBlock = [
	"@theme {",
	`  --font-sans: ${typography.fonts.sans};`,
	`  --font-display: ${typography.fonts.display};`,
	`  --radius-xl: ${typography.radii.xl};`,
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
	"/* @generated by src/next/generated/styles/generate.mjs from assets/styles/*.toml -- do not edit by hand. */";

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
		console.error("styles: run: node src/next/generated/styles/generate.mjs");
		process.exit(1);
	}
	console.log("styles: generated files are fresh");
	process.exit(0);
}

for (const [name, text] of outputs) writeFileSync(path.join(outDir, name), text);
console.log(
	`styles: wrote generated.css, generated-accents.ts, generated-colors.ts (${Object.keys(primitives).length} primitives, ${accents.length} accents)`,
);
