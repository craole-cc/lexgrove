import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { loadProjectConfig } from "@/typescript/scripts/resolve-config.mjs";

const root = mkdtempSync(path.join(tmpdir(), "lexgrove-config-"));
const configDir = path.join(root, "configuration");

function write(relative: string, body: string) {
	const file = path.join(root, relative);
	mkdirSync(path.dirname(file), { recursive: true });
	writeFileSync(file, body);
}

write(
	"configuration/mod.toml",
	'[application]\nname = "Fixture"\nslug = "fixture"\n\n[config]\nsources = ["../config.local.toml", "../config.toml", ".", "{xdg_config}/{slug}"]\n',
);
write("config.toml", '[app]\nname = "base"\n\n[shared]\nvalue = "root-file"\n');
write("config.local.toml", '[shared]\nvalue = "local"\n');
// Folder files merge at their path-as-keys position: app.name here loses to
// the file entries listed above the "." folder in the master sources.
write("configuration/app.toml", 'name = "folder"\n');
write("configuration/app/extra.toml", "deep = true\n");
write("configuration/shared.toml", 'value = "folder"\nfolder_only = "yes"\n');
write("configuration/tool/main.toml", 'level = "main"\nmain_only = true\n');
write("configuration/tool/_.toml", 'level = "underscore"\nown = true\n');
write("configuration/tool/mod.toml", 'level = "mod"\n');
write(
	"configuration/tool/sub/mod.toml",
	'own = "sub"\nsources = ["b.toml", "a.toml"]\n',
);
write("configuration/tool/sub/a.toml", 'v = "a"\nonly_a = 1\n');
write("configuration/tool/sub/b.toml", 'v = "b"\n');
write("configuration/tool/sub/c.toml", 'v = "c"\n');
write("configuration/idx/index.toml", 'k = "index"\n');
write("configuration/yamltest/main.yaml", "level: yamlmain\n");
write("configuration/yamltest/_.toml", 'level = "underscore"\n');
write("configuration/yamltest/data.yaml", "x: 1\nnested:\n  ok: true\n");

const startDir = path.join(root, "nested", "deep");
mkdirSync(startDir, { recursive: true });

afterAll(() => {
	rmSync(root, { recursive: true, force: true });
});

describe("loadProjectConfig", () => {
	it("walks up to the master and deep-merges layers in priority order", () => {
		const { config } = loadProjectConfig(startDir);
		// Clone-local file (first in sources) beats the project file, which
		// beats the modular folder files.
		expect(config.shared.value).toBe("local");
		expect(config.shared.folder_only).toBe("yes");
		expect(config.app.name).toBe("base");
		// Keys-as-folders: configuration/app/extra.toml lands at app.extra.
		expect(config.app.extra.deep).toBe(true);
		// Master identity seeds the merged config.
		expect(config.application.slug).toBe("fixture");
	});

	it("traces the effective layer stack, master first, templates skipped", () => {
		const { layers } = loadProjectConfig(startDir);
		expect(layers[0]).toBe(path.join(configDir, "mod.toml"));
		expect(layers).toContain(path.join(root, "config.local.toml"));
		expect(layers).toContain(path.join(configDir, "app", "extra.toml"));
		expect(
			layers.filter((layer) => layer === path.join(configDir, "mod.toml")),
		).toHaveLength(1);
		expect(layers.some((layer) => layer.includes("{"))).toBe(false);
	});

	it("honours per-directory entry files and their sources", () => {
		const { config, layers } = loadProjectConfig(startDir);
		// main.toml outranks _.toml as tool's entry; the losing entry-named
		// files are ordinary stem layers (tool.mod, tool._).
		expect(config.tool.level).toBe("main");
		expect(config.tool.main_only).toBe(true);
		expect(config.tool.own).toBeUndefined();
		expect(config.tool._.level).toBe("underscore");
		expect(config.tool._.own).toBe(true);
		expect(config.tool.mod.level).toBe("mod");
		// sub's entry sources (highest first: b above a) govern inclusion and
		// order: c.toml is excluded and the directive itself is not merged.
		expect(config.tool.sub.v).toBe("b");
		expect(config.tool.sub.only_a).toBe(1);
		expect(config.tool.sub.own).toBe("sub");
		expect(config.tool.sub.c).toBeUndefined();
		expect(config.tool.sub.sources).toBeUndefined();
		// index.toml is an acceptable entry name too.
		expect(config.idx.k).toBe("index");
		// main.yaml beats _.toml (stem precedence beats extension), and YAML
		// files parse in entry and stem positions alike.
		expect(config.yamltest.level).toBe("yamlmain");
		expect(config.yamltest._.level).toBe("underscore");
		expect(config.yamltest.data.x).toBe(1);
		expect(config.yamltest.data.nested.ok).toBe(true);
		expect(layers).toContain(path.join(configDir, "tool", "main.toml"));
		expect(layers).toContain(path.join(configDir, "tool", "_.toml"));
		expect(layers).not.toContain(path.join(configDir, "tool", "sub", "c.toml"));
	});
});
