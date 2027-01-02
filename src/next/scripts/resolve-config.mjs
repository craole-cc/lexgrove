import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { parse as parseToml } from "smol-toml";

/**
 * Layered project configuration resolution (see documentation/CONFIGURATION.md).
 *
 * The master file `.config/main.toml` (found by walking up from `startDir`)
 * seeds the merged result and lists `config.sources` highest-priority first,
 * PATH-like. File entries merge at the root; folder entries expand
 * recursively to every TOML/JSONC file beneath them, where a file's key path
 * is its directory path below the folder plus its file stem (for example
 * `toolchain/next/commands.toml` merges at `toolchain.next.commands`).
 * Templated entries (containing "{") are runtime-only and skipped here.
 * Deep merge: tables merge recursively, scalars and arrays replace.
 */

const SUPPORTED_EXTENSIONS = new Set([".toml", ".jsonc", ".json"]);

export function findMaster(startDir) {
	let dir = path.resolve(startDir);
	for (;;) {
		const candidate = path.join(dir, ".config", "main.toml");
		if (existsSync(candidate)) return candidate;
		const parent = path.dirname(dir);
		if (parent === dir) {
			throw new Error(`no .config/main.toml found at or above ${startDir}`);
		}
		dir = parent;
	}
}

function stripJsonComments(source) {
	let out = "";
	let inString = false;
	let escaped = false;
	for (let i = 0; i < source.length; i++) {
		const c = source[i];
		if (inString) {
			out += c;
			if (escaped) escaped = false;
			else if (c === "\\") escaped = true;
			else if (c === '"') inString = false;
			continue;
		}
		if (c === '"') {
			inString = true;
			out += c;
		} else if (c === "/" && source[i + 1] === "/") {
			while (i < source.length && source[i] !== "\n") i++;
			if (i < source.length) out += "\n";
		} else if (c === "/" && source[i + 1] === "*") {
			i += 2;
			while (i < source.length && !(source[i] === "*" && source[i + 1] === "/")) {
				if (source[i] === "\n") out += "\n";
				i++;
			}
			i++;
		} else {
			out += c;
		}
	}
	return out;
}

function stripTrailingCommas(source) {
	let out = "";
	let inString = false;
	let escaped = false;
	for (let i = 0; i < source.length; i++) {
		const c = source[i];
		if (inString) {
			out += c;
			if (escaped) escaped = false;
			else if (c === "\\") escaped = true;
			else if (c === '"') inString = false;
			continue;
		}
		if (c === '"') {
			inString = true;
			out += c;
			continue;
		}
		if (c === ",") {
			let j = i + 1;
			while (j < source.length && /\s/.test(source[j])) j++;
			if (source[j] === "]" || source[j] === "}") continue;
		}
		out += c;
	}
	return out;
}

function parseLayerFile(file) {
	const text = readFileSync(file, "utf8");
	const ext = path.extname(file).toLowerCase();
	if (ext === ".toml") return parseToml(text);
	if (ext === ".jsonc" || ext === ".json") {
		return JSON.parse(stripTrailingCommas(stripJsonComments(text)));
	}
	throw new Error(`unsupported configuration format: ${file}`);
}

function collectFiles(dir, out) {
	const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
		a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
	);
	for (const entry of entries) {
		const full = path.join(dir, entry.name);
		if (statSync(full).isDirectory()) {
			collectFiles(full, out);
		} else if (SUPPORTED_EXTENSIONS.has(path.extname(full).toLowerCase())) {
			out.push(full);
		}
	}
}

function isPlainObject(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function deepMerge(base, overlay) {
	if (isPlainObject(base) && isPlainObject(overlay)) {
		for (const [key, value] of Object.entries(overlay)) {
			base[key] = key in base ? deepMerge(base[key], value) : value;
		}
		return base;
	}
	return overlay;
}

function wrapLayer(folder, file) {
	const relative = path.relative(folder, file);
	const parts = relative.split(path.sep);
	const stem = parts.pop().replace(/\.[^.]*$/, "");
	let value = parseLayerFile(file);
	for (const part of [stem, ...parts.reverse()]) {
		value = { [part]: value };
	}
	return value;
}

/**
 * @param {string} startDir directory to walk up from when locating the master file
 * @returns {{ config: any, masterPath: string, layers: string[] }}
 */
export function loadProjectConfig(startDir) {
	const masterPath = findMaster(startDir);
	const masterDir = path.dirname(masterPath);
	const master = parseLayerFile(masterPath);
	const sources = Array.isArray(master?.config?.sources)
		? master.config.sources.filter((entry) => typeof entry === "string")
		: [];
	const layers = [masterPath];
	let config = deepMerge({}, master);
	for (const entry of [...sources].reverse()) {
		if (entry.includes("{")) continue;
		const target = path.resolve(masterDir, entry);
		if (!existsSync(target)) continue;
		if (statSync(target).isDirectory()) {
			const files = [];
			collectFiles(target, files);
			for (const file of files) {
				if (file === masterPath) continue;
				layers.push(file);
				config = deepMerge(config, wrapLayer(target, file));
			}
		} else {
			layers.push(target);
			config = deepMerge(config, parseLayerFile(target));
		}
	}
	return { config, masterPath, layers };
}
