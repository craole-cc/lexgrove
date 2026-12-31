import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

// This app lives in src/next inside a repo-root workspace: pin both roots
// to the repo root so Turbopack resolution and standalone tracing agree.
const projectDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(projectDir, "..", "..");

// Env lives at the repo root (one .env for every tool, this checkout
// included). Next only auto-loads env from this project dir, so load
// the root files here. Real environment variables always win
// (loadEnvFile never overwrites), matching dotenv precedence.
const envBefore = new Set(Object.keys(process.env));
for (const name of [".env.local", ".env"]) {
	try {
		process.loadEnvFile(path.join(repoRoot, name));
	} catch {
		// Optional: absent on deployments/CI, which inject real env.
	}
}
// Node's loader does not expand ${VAR} references (Next's dotenv does).
// Expand only the keys we just loaded, e.g.
// NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_HOST}:${NEXT_PUBLIC_APP_PORT}.
for (let pass = 0; pass < 2; pass++) {
	for (const key of Object.keys(process.env)) {
		if (envBefore.has(key)) continue;
		const value = process.env[key];
		if (value?.includes("${")) {
			process.env[key] = value.replace(
				/\$\{([^}]+)\}/g,
				(_, k: string) => process.env[k] ?? "",
			);
		}
	}
}

const nextConfig: NextConfig = {
	outputFileTracingRoot: repoRoot,
	// Turbopack root is the repo root so resolution can reach the root
	// node_modules and the shared src/common + assets trees.
	turbopack: {
		root: repoRoot,
	},
	reactStrictMode: true,
	distDir: process.env.NEXT_DIST_DIR || undefined,
	allowedDevOrigins: process.env.NEXT_DEV_ALLOWED_ORIGINS?.split(",")
		.map((s) => s.trim())
		.filter(Boolean),
	// Set NEXT_OUTPUT_STANDALONE=1 (the Nix package does) for a self-contained server bundle.
	output: process.env.NEXT_OUTPUT_STANDALONE === "1" ? "standalone" : undefined,
	experimental: {
		optimizePackageImports: ["lucide-react"],
		webpackMemoryOptimizations: true,
	},
	async headers() {
		return [
			{
				source: "/(.*)",
				headers: [
					{ key: "X-Content-Type-Options", value: "nosniff" },
					{ key: "X-Frame-Options", value: "SAMEORIGIN" },
					{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
					{
						key: "Permissions-Policy",
						value: "camera=(), microphone=(), geolocation=()",
					},
					{
						key: "Content-Security-Policy",
						value:
							"default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https://*.supabase.co https://api.openai.com wss://*.supabase.co; worker-src 'self' blob:; manifest-src 'self'; frame-ancestors 'self'",
					},
				],
			},
		];
	},
};

export default nextConfig;
