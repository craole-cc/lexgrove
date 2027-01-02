import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
	root: path.resolve(__dirname, "../../.."),
	cacheDir: path.resolve(__dirname, "node_modules/.vite"),
	resolve: { alias: { "@": path.resolve(__dirname, "..") } },
	test: {
		fsModuleCachePath: path.resolve(__dirname, "node_modules/.vitest-cache"),
		coverage: { reportsDirectory: "code/typescript/next/log/tests/coverage" },
		include: ["code/typescript/next/tests/unit/**/*.test.ts"],
		environment: "node",
	},
});
