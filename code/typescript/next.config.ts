import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadProjectConfig } from "./scripts/resolve-config.mjs";
import type { NextConfig } from "next";

// This app lives in code/typescript inside a repo-root workspace: pin both roots
// to the repo root so Turbopack resolution and standalone tracing agree.
const projectDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(projectDir, "..", "..");

// Env lives at the repo root (one .env for every tool, this checkout
// included). Next only auto-loads env from this project dir, so load
// the root files here. Real environment variables are not overwritten
// by loadEnvFile, matching dotenv precedence.
for (const name of [".env.local", ".env"]) {
	try {
		process.loadEnvFile(path.join(repoRoot, name));
	} catch {
		// Optional: absent on deployments/CI, which inject real env.
	}
}
// Node's loader does not expand ${VAR} references (Next's dotenv does),
// and a shell that sourced .env without expansion can export the
// literal template (e.g. NEXT_PUBLIC_APP_URL=${HOST}:${PORT}), which
// would otherwise win over the loaded file and crash `new URL(...)`
// in the layout. Expand references in every value; unknown variables
// are left untouched.
for (let pass = 0; pass < 2; pass++) {
	for (const key of Object.keys(process.env)) {
		const value = process.env[key];
		if (value?.includes("${")) {
			process.env[key] = value.replace(
				/\$\{([^}]+)\}/g,
				(match, k: string) => process.env[k] ?? match,
			);
		}
	}
}

const projectConfig = loadProjectConfig(projectDir).config;
const development = (
	projectConfig.toolchain as {
		typescript: { development: { host: string; port: string | number } };
	}
).typescript.development;
const application = projectConfig.application as {
	env_prefix: string;
	features: {
		billing: boolean;
		"ai-tutor": {
			enable: boolean;
			provider: string;
			model: string;
			limit: { requests: number; period: string };
		};
	};
};
const aiTutor = application.features["ai-tutor"];

if (aiTutor.provider !== "groq") {
	throw new Error(`Unsupported AI provider: ${aiTutor.provider}`);
}
if (aiTutor.limit.period !== "day") {
	throw new Error(`Unsupported AI limit period: ${aiTutor.limit.period}`);
}

const nextConfig: NextConfig = {
	env: {
		// Derived from application.env_prefix in the master config at build time,
		// mirroring the Rust configuration crate's ENV_PREFIX: server code
		// looks up app-prefixed variables as `${APP_ENV_PREFIX}_<NAME>`.
		APP_ENV_PREFIX: application.env_prefix,
		// On Vercel, fall back to the deployment's own URL so canonical/
		// OG/sitemap URLs are correct without a dashboard env var;
		// an explicit NEXT_PUBLIC_APP_URL always wins.
		NEXT_PUBLIC_APP_URL:
			process.env.NEXT_PUBLIC_APP_URL ??
			(process.env.VERCEL_PROJECT_PRODUCTION_URL
				? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
				: undefined) ??
			(process.env.VERCEL_URL
				? `https://${process.env.VERCEL_URL}`
				: undefined) ??
			`${development.host}:${development.port}`,
		NEXT_PUBLIC_ENABLE_AI:
			process.env.NEXT_PUBLIC_ENABLE_AI ?? String(aiTutor.enable),
		NEXT_PUBLIC_ENABLE_BILLING:
			process.env.NEXT_PUBLIC_ENABLE_BILLING ??
			String(application.features.billing),
		AI_PROVIDER: aiTutor.provider,
		AI_MODEL: process.env.AI_MODEL ?? aiTutor.model,
		AI_DAILY_LIMIT:
			process.env.AI_DAILY_LIMIT ?? String(aiTutor.limit.requests),
	},
	outputFileTracingRoot: repoRoot,
	// Turbopack root is the repo root so resolution can reach the root
	// node_modules and the shared assets tree.
	turbopack: {
		root: repoRoot,
	},
	reactStrictMode: true,
	distDir: process.env.NEXT_DIST_DIR || undefined,
	allowedDevOrigins: process.env.HOSTS?.split(",")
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
