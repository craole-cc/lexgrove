import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { loadProjectConfig } from "./resolve-config.mjs";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const config = loadProjectConfig(root).config;
const require = createRequire(import.meta.url);
const child = spawn(process.execPath, [require.resolve("next/dist/bin/next"), "dev", "code/typescript/next", "--port", String(config.toolchain.typescript.next.development.port), ...process.argv.slice(2)], { cwd: root, stdio: "inherit" });
child.on("error", (error) => { console.error(error); process.exitCode = 1; });
child.on("exit", (code, signal) => { if (signal) process.kill(process.pid, signal); else process.exitCode = code ?? 1; });
