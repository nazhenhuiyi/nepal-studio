#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const skillScript = path.resolve(
  currentDir,
  "../.codex/skills/nepal-agent-eval/scripts/eval-summary.mjs"
);

const result = spawnSync(process.execPath, [skillScript, ...process.argv.slice(2)], {
  stdio: "inherit",
});

if (result.error) {
  throw result.error;
}

process.exit(result.status ?? 1);
