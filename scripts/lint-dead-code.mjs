#!/usr/bin/env node
/**
 * lint-dead-code.mjs
 *
 * CI guard that fails if:
 *   1. Any file in client/src/pages/*.tsx is not imported in client/src/App.tsx
 *   2. Any file in server/routers/*.ts (non-test) is not imported in server/routers.ts
 *
 * Run via: node scripts/lint-dead-code.mjs
 * Or via:  pnpm lint:dead-code
 */

import { readFileSync, readdirSync } from "fs";
import { join, basename } from "path";
import { fileURLToPath } from "url";
import { dirname } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

// ── Helpers ──────────────────────────────────────────────────────────────────

function readFile(path) {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return "";
  }
}

function listFiles(dir, ext) {
  try {
    return readdirSync(dir)
      .filter((f) => f.endsWith(ext))
      .map((f) => basename(f, ext));
  } catch {
    return [];
  }
}

// ── 1. Check client pages vs App.tsx ─────────────────────────────────────────

const appTsx = readFile(join(root, "client/src/App.tsx"));
const pageNames = listFiles(join(root, "client/src/pages"), ".tsx");

const deadPages = pageNames.filter((name) => !appTsx.includes(name));

// ── 2. Check server routers vs routers.ts ────────────────────────────────────

const routerIndex = readFile(join(root, "server/routers.ts"));
const routerNames = listFiles(join(root, "server/routers"), ".ts").filter(
  (name) => !name.endsWith(".test")
);

const deadRouters = routerNames.filter(
  (name) => !routerIndex.includes(`"./routers/${name}"`)
);

// ── Report ────────────────────────────────────────────────────────────────────

let hasErrors = false;

if (deadPages.length > 0) {
  console.error("\n❌  DEAD PAGES — not referenced in client/src/App.tsx:");
  deadPages.forEach((p) => console.error(`     client/src/pages/${p}.tsx`));
  hasErrors = true;
} else {
  console.log("✅  All page files are referenced in App.tsx");
}

if (deadRouters.length > 0) {
  console.error("\n❌  DEAD ROUTERS — not imported in server/routers.ts:");
  deadRouters.forEach((r) => console.error(`     server/routers/${r}.ts`));
  hasErrors = true;
} else {
  console.log("✅  All router files are imported in server/routers.ts");
}

if (hasErrors) {
  console.error(
    "\n💡  Fix: either import the file in the index, or delete it.\n"
  );
  process.exit(1);
} else {
  console.log("\n✅  No dead code detected.\n");
  process.exit(0);
}
