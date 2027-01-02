import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { parse as parseToml } from "smol-toml";
import { parse as parseYaml } from "yaml";

/**
 * Layered project configuration resolution (see documentation/CONFIGURATION.md).
 *
 * The master file is the `configuration` folder's entry file, found by walking up
 * from `startDir` (entry names by precedence: `main`/`_`/`mod`/`index`/`default` ×
 * `toml`/`jsonc`/`json`/`yaml`). It seeds the merged result and lists
 * `config.sources` highest-priority first, PATH-like. File entries merge at
 * the root; folder entries expand recursively. Within any folder, the entry
 * file merges at the folder's key path and every other TOML/JSONC file
 * merges at its path-as-keys position (directory path plus file stem, for
 * example `toolchain/typescript/commands/app/next/dev.toml` merges at
 * `toolchain.typescript.commands.app.next.dev`); an entry may instead declare its own
 * `sources` list (highest first, relative to the folder) to govern which
 * files merge at the folder's key path and in what order. Templated entries
 * (containing "{") are runtime-only and skipped here. Deep merge: tables
 * merge recursively, scalars and arrays replace.
 */

const SUPPORTED_EXTENSIONS = new Set([".toml", ".jsonc", ".json", ".yaml"]);

// Per-directory entry-point filenames, highest precedence first. The
// first one present in a folder is that folder's entry: it merges at
// the folder's key path. Other entry-named files are ordinary stem layers.
const ENTRY_STEMS = ["main", "_", "mod", "index", "default"];
const ENTRY_EXTENSIONS = ["toml", "jsonc", "json", "yaml"];
const ENTRY_NAMES = ENTRY_STEMS.flatMap((stem) =>
	ENTRY_EXTENSIONS.map((extension) => `${stem}.${extension}`),
);

export function findMaster(startDir) {
	let dir = path.resolve(startDir);
	for (;;) {
	  for (const name of ENTRY_NAMES) {
	    const candidate = path.join(dir, "configuration", name);
	    if (existsSync(candidate)) return candidate;
	  }
	  const parent = path.dirname(dir);
	  if (parent === dir) {
	    throw new Error(
	      `no configuration entry file (${ENTRY_NAMES.join(", ")}) found at or above ${startDir}`,
	    );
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
	if (ext === ".yaml") return parseYaml(text) ?? {};
	throw new Error(`unsupported configuration format: ${file}`);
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

function normalizeRelative(item) {
	const parts = [];
	for (const segment of item.split("/")) {
	  if (segment === "" || segment === ".") continue;
	  if (segment === "..") {
	    if (parts.length === 0) return null;
	    parts.pop();
	  } else {
	    parts.push(segment);
	  }
	}
	return parts;
}

function wrapParts(parts, value) {
	let wrapped = value;
	for (const part of [...parts].reverse()) wrapped = { [part]: wrapped };
	return wrapped;
}

function stemOf(file) {
	return path.basename(file).replace(/\.[^.]*$/, "");
}

// Expand one folder into ordered layers (lowest first). The folder's entry
// file (first by ENTRY_NAMES precedence) merges at the folder's key path;
// when it declares `sources`, that list (highest first, entries relative to
// the folder) governs which files merge at the folder's key path and in
// what order, instead of the alphabetical-all expansion.
function expandFolder(dir, prefix, masterPath) {
	const names = readdirSync(dir).sort();
	const entryName = ENTRY_NAMES.find(
	  (name) =>
	    names.includes(name) && statSync(path.join(dir, name)).isFile(),
	);
	const entryPath = entryName ? path.join(dir, entryName) : null;
	const out = [];
	let ownSources = null;
	if (entryPath && entryPath !== masterPath) {
	  const content = parseLayerFile(entryPath);
	  let data = content;
	  if (isPlainObject(content) && Array.isArray(content.sources)) {
	    ownSources = content.sources.filter((entry) => typeof entry === "string");
	    data = { ...content };
	    delete data.sources;
	  }
	  out.push({ file: entryPath, value: wrapParts(prefix, data) });
	}
	if (ownSources) {
	  for (const item of [...ownSources].reverse()) {
	    if (item.includes("{")) continue;
	    const relParts = normalizeRelative(item);
	    if (!relParts || relParts.length === 0) continue;
	    const target = path.join(dir, ...relParts);
	    if (!existsSync(target)) continue;
	    if (statSync(target).isDirectory()) {
	      out.push(...expandFolder(target, [...prefix, ...relParts], masterPath));
	    } else if (
	      SUPPORTED_EXTENSIONS.has(path.extname(target).toLowerCase()) &&
	      target !== entryPath &&
	      target !== masterPath
	    ) {
	      out.push({
	        file: target,
	        value: wrapParts(prefix, parseLayerFile(target)),
	      });
	    }
	  }
	  return out;
	}
	for (const name of names) {
	  const full = path.join(dir, name);
	  if (statSync(full).isDirectory()) {
	    out.push(...expandFolder(full, [...prefix, name], masterPath));
	  } else if (
	    SUPPORTED_EXTENSIONS.has(path.extname(full).toLowerCase()) &&
	    full !== entryPath &&
	    full !== masterPath
	  ) {
	    out.push({
	      file: full,
	      value: wrapParts([...prefix, stemOf(full)], parseLayerFile(full)),
	    });
	  }
	}
	return out;
}

/**
 * @param {string} startDir directory to walk up from when locating the master file
 * @returns {{ config: any, masterPath: string, layers: string[] }}
 */export function loadProjectConfig(startDir) {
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
			for (const layer of expandFolder(target, [], masterPath)) {
				layers.push(layer.file);
				config = deepMerge(config, layer.value);
			}
		} else {
			layers.push(target);
			config = deepMerge(config, parseLayerFile(target));
		}
	}
	return { config, masterPath, layers };
}
