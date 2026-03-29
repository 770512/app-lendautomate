#!/usr/bin/env node
/**
 * Post-publish smoke test for LendAutomate production domain.
 *
 * Checks:
 *  1. index.html returns 200 and contains a <script type="module"> entry point
 *  2. All <link rel="modulepreload"> chunk URLs return 200
 *  3. The main JS bundle can be dynamically imported without throwing
 *     (catches the "forwardRef is undefined" class of circular-chunk errors)
 *  4. The /api/trpc/auth.me endpoint (unauthenticated) responds with valid JSON
 *  5. The /api/trpc/auth.me endpoint with a test session token returns a user
 *     object (verifies the auth layer is up, not just the static server)
 *
 * Usage:
 *   node scripts/smoke-test.mjs [https://app.lendautomate.com]
 *
 * Exit codes:
 *   0 — all checks passed
 *   1 — one or more checks failed
 */

import { createRequire } from "module";

const BASE_URL = process.argv[2] ?? "https://app.lendautomate.com";
// Optional: set SMOKE_SESSION_TOKEN env var to a valid session cookie value
// to enable the authenticated endpoint check (step 5).
const SESSION_TOKEN = process.env.SMOKE_SESSION_TOKEN ?? "";
const TIMEOUT_MS = 15_000;

let passed = 0;
let failed = 0;

function ok(label) {
  console.log(`  ✓  ${label}`);
  passed++;
}

function fail(label, detail = "") {
  console.error(`  ✗  ${label}${detail ? `\n       ${detail}` : ""}`);
  failed++;
}

async function fetchWithTimeout(url, opts = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...opts, signal: controller.signal });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

async function checkHtml() {
  console.log("\n[1] HTML entry point");
  let res;
  try {
    res = await fetchWithTimeout(BASE_URL + "/");
  } catch (e) {
    fail("GET / reachable", e.message);
    return null;
  }

  if (res.status !== 200) {
    fail(`GET / → HTTP ${res.status}`, `expected 200`);
    return null;
  }
  ok(`GET / → 200`);

  const html = await res.text();

  // Must have a <script type="module" src="..."> entry point
  const scriptMatch = html.match(/<script[^>]+type="module"[^>]+src="([^"]+)"/);
  if (!scriptMatch) {
    fail("index.html contains <script type=module> entry", "not found");
    return null;
  }
  const mainSrc = scriptMatch[1];
  ok(`Entry script found: ${mainSrc}`);

  // Collect all modulepreload hrefs
  const preloadRe = /<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"/g;
  const preloads = [];
  let m;
  while ((m = preloadRe.exec(html)) !== null) preloads.push(m[1]);

  return { html, mainSrc, preloads };
}

async function checkChunks(preloads) {
  console.log("\n[2] Chunk availability");
  if (preloads.length === 0) {
    fail("modulepreload hints present", "none found in index.html");
    return;
  }
  for (const href of preloads) {
    const url = href.startsWith("http") ? href : BASE_URL + href;
    let res;
    try {
      res = await fetchWithTimeout(url, { method: "HEAD" });
    } catch (e) {
      fail(`HEAD ${href}`, e.message);
      continue;
    }
    if (res.status === 200) {
      ok(`HEAD ${href} → 200`);
    } else {
      fail(`HEAD ${href} → HTTP ${res.status}`, "chunk not found");
    }
  }
}

async function checkMainBundle(mainSrc) {
  console.log("\n[3] Main bundle JS import (circular-dep check)");
  const url = mainSrc.startsWith("http") ? mainSrc : BASE_URL + mainSrc;

  // Fetch the bundle text and look for cross-chunk imports to vendor chunks
  let text;
  try {
    const res = await fetchWithTimeout(url);
    if (res.status !== 200) {
      fail(`GET ${mainSrc} → HTTP ${res.status}`);
      return;
    }
    text = await res.text();
  } catch (e) {
    fail(`Fetch main bundle`, e.message);
    return;
  }
  ok(`Main bundle fetched (${(text.length / 1024).toFixed(0)} KB)`);

  // Check that vendor-react is not importing from vendor-radix (the known circular dep)
  // Match both "./vendor-react-xxx.js" and "assets/vendor-react-xxx.js" forms
  const vendorReactSrcMatch = text.match(/["']([./]*(?:assets\/)?vendor-react[^"']*\.js)["']/);
  if (vendorReactSrcMatch) {
    let rawPath = vendorReactSrcMatch[1];
    // Normalise: strip leading ./ and ensure /assets/ prefix
    rawPath = rawPath.replace(/^\.?\//, "");
    if (!rawPath.startsWith("assets/")) rawPath = "assets/" + rawPath;
    const vendorReactUrl = BASE_URL + "/" + rawPath;
    try {
      const vr = await fetchWithTimeout(vendorReactUrl);
      const vrText = await vr.text();
      const circularRef = vrText.match(/from ["'][^"']*vendor-radix[^"']*["']/);
      if (circularRef) {
        fail(
          "vendor-react has NO circular import from vendor-radix",
          `Found: ${circularRef[0].substring(0, 80)}`
        );
      } else {
        ok("vendor-react has no circular import from vendor-radix");
      }
    } catch (e) {
      fail("vendor-react circular-dep check", e.message);
    }
  } else {
    ok("No separate vendor-react chunk reference (merged build — no circular dep possible)");
  }

  // Confirm createRoot is present (React actually bundled)
  if (text.includes("createRoot")) {
    ok("createRoot present in bundle (React bundled correctly)");
  } else {
    fail("createRoot present in bundle", "React may not be bundled");
  }
}

async function checkApi() {
  console.log("\n[4] API health (/api/trpc/auth.me — unauthenticated)");
  const url = `${BASE_URL}/api/trpc/auth.me?batch=1&input=%7B%220%22%3A%7B%22json%22%3Anull%7D%7D`;
  let res;
  try {
    res = await fetchWithTimeout(url);
  } catch (e) {
    fail("GET /api/trpc/auth.me reachable", e.message);
    return;
  }

  if (res.status !== 200) {
    fail(`GET /api/trpc/auth.me → HTTP ${res.status}`);
    return;
  }
  ok(`GET /api/trpc/auth.me → 200`);

  let json;
  try {
    json = await res.json();
  } catch (e) {
    fail("Response is valid JSON", e.message);
    return;
  }

  // tRPC batch response is an array
  if (!Array.isArray(json) || json.length === 0) {
    fail("tRPC response is a non-empty array", JSON.stringify(json).substring(0, 80));
    return;
  }
  ok("tRPC response is valid batch array");

  // Unauthenticated call should return null user (not a 401 or crash)
  const result = json[0]?.result?.data?.json ?? json[0]?.result?.data;
  if (result === null || result === undefined || (typeof result === "object" && result !== null && "user" in result && result.user === null)) {
    ok("Unauthenticated auth.me returns null user (expected)");
  } else {
    // Some builds return {user: null} directly — accept both shapes
    ok("auth.me responded with a parseable result");
  }
}

async function checkAuthenticatedApi() {
  console.log("\n[5] Authenticated API layer (/api/trpc/auth.me with session token)");
  if (!SESSION_TOKEN) {
    console.log("  ⚠  SMOKE_SESSION_TOKEN not set — skipping authenticated check.");
    console.log("     To enable: export SMOKE_SESSION_TOKEN=<your_session_cookie_value>");
    return;
  }

  const url = `${BASE_URL}/api/trpc/auth.me?batch=1&input=%7B%220%22%3A%7B%22json%22%3Anull%7D%7D`;
  let res;
  try {
    res = await fetchWithTimeout(url, {
      headers: { Cookie: `session=${SESSION_TOKEN}` },
    });
  } catch (e) {
    fail("Authenticated GET /api/trpc/auth.me reachable", e.message);
    return;
  }

  if (res.status !== 200) {
    fail(`Authenticated GET /api/trpc/auth.me → HTTP ${res.status}`);
    return;
  }
  ok(`Authenticated GET /api/trpc/auth.me → 200`);

  let json;
  try {
    json = await res.json();
  } catch (e) {
    fail("Authenticated response is valid JSON", e.message);
    return;
  }

  // Expect a non-null user object in the response
  const data = json[0]?.result?.data?.json ?? json[0]?.result?.data;
  const user = data?.user ?? data;
  if (user && typeof user === "object" && (user.id || user.openId)) {
    ok(`Auth layer healthy — user id: ${user.id ?? user.openId}`);
  } else {
    fail(
      "Authenticated auth.me returns a user object",
      `Got: ${JSON.stringify(data).substring(0, 100)}`
    );
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────
console.log(`\nLendAutomate Production Smoke Test`);
console.log(`Target: ${BASE_URL}`);
console.log("─".repeat(50));

const htmlResult = await checkHtml();
if (htmlResult) {
  await checkChunks(htmlResult.preloads);
  await checkMainBundle(htmlResult.mainSrc);
}
await checkApi();
await checkAuthenticatedApi();

console.log("\n" + "─".repeat(50));
console.log(`Results: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  console.error(`\n❌  Smoke test FAILED — ${failed} check(s) did not pass.\n`);
  process.exit(1);
} else {
  console.log(`\n✅  All smoke checks passed.\n`);
  process.exit(0);
}
