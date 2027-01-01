import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
	root: path.resolve(__dirname, "../.."),
	resolve: { alias: { "@": path.resolve(__dirname, "..") } },
	test: {
		coverage: { reportsDirectory: "src/next/log/tests/coverage" },
		include: ["src/next/tests/unit/**/*.test.ts"],
		environment: "node",
	},
});
