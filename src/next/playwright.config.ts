import path from "node:path";
import { readFileSync } from "node:fs";
import { parse } from "smol-toml";
import { defineConfig, devices } from "@playwright/test";

const development = (
	parse(readFileSync(path.resolve(__dirname, "../../config.toml"), "utf8"))
		.toolchain as {
		next: { development: { host: string; port: string | number } };
	}
).next.development;
const devUrl = `${development.host}:${development.port}`;

process.env.PLAYWRIGHT_LAST_RUN_OUTPUT_FILE ??= path.resolve(
	__dirname,
	"log/playwright/test.json",
);

export default defineConfig({
	outputDir: "log/playwright",
	testDir: "./tests/e2e",
	timeout: 90_000,
	expect: { timeout: 10_000 },
	fullyParallel: false,
	workers: 1,
	reporter: "list",
	use: {
		baseURL: process.env.PLAYWRIGHT_BASE_URL ?? devUrl,
		viewport: { width: 1280, height: 900 },
		trace: "retain-on-failure",
		// In the Nix dev shell this points at the Nix-provided Chromium.
		launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
			? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
			: undefined,
	},
	projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
	webServer: process.env.PLAYWRIGHT_BASE_URL
		? undefined
		: {
				cwd: path.resolve(__dirname, "../.."),
				command: `pnpm --dir src/next exec next dev . --port ${development.port} --hostname 0.0.0.0`,
				url: devUrl,
				reuseExistingServer: false,
				timeout: 180_000,
			},
});
