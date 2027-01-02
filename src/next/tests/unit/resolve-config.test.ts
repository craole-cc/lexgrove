import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { loadProjectConfig } from "@/next/scripts/resolve-config.mjs";

const root = mkdtempSync(path.join(tmpdir(), "lexgrove-config-"));
const configDir = path.join(root, ".config");

function write(relative: string, body: string) {
	const file = path.join(root, relative);
	mkdirSync(path.dirname(file), { recursive: true });
	writeFileSync(file, body);
}

write(
	".config/main.toml",
	'[application]\nname = "Fixture"\nslug = "fixture"\n\n[config]\nsources = ["../config.local.toml", "../config.toml", ".", "{xdg_config}/{slug}"]\n',
);
write("config.toml", '[app]\nname = "base"\n\n[shared]\nvalue = "root-file"\n');
write("config.local.toml", '[shared]\nvalue = "local"\n');
// Folder files merge at their path-as-keys position: app.name here loses to
// the file entries listed above the "." folder in the master sources.
write(".config/app.toml", 'name = "folder"\n');
write(".config/app/extra.toml", "deep = true\n");
write(".config/shared.toml", 'value = "folder"\nfolder_only = "yes"\n');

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
		// Keys-as-folders: .config/app/extra.toml lands at app.extra.
		expect(config.app.extra.deep).toBe(true);
		// Master identity seeds the merged config.
		expect(config.application.slug).toBe("fixture");
	});

	it("traces the effective layer stack, master first, templates skipped", () => {
		const { layers } = loadProjectConfig(startDir);
		expect(layers[0]).toBe(path.join(configDir, "main.toml"));
		expect(layers).toContain(path.join(root, "config.local.toml"));
		expect(layers).toContain(path.join(configDir, "app", "extra.toml"));
		expect(
			layers.filter((layer) => layer === path.join(configDir, "main.toml")),
		).toHaveLength(1);
		expect(layers.some((layer) => layer.includes("{"))).toBe(false);
	});
});
