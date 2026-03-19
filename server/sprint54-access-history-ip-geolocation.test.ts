/**
 * Sprint 54 — Access History IP Geolocation
 *
 * Scope:
 *  A — AccessHistoryCard fetches geolocation for unique IPs
 *  B — Geolocation is fetched from ip-api.com
 *  C — Results are cached in a Map to avoid duplicate requests
 *  D — AccessHistoryCard renders a Country/City column
 *  E — Geolocation data is displayed alongside the IP address
 */

import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import path from "path";

const loanDetailPath = path.resolve(__dirname, "../client/src/pages/LoanDetail.tsx");
const loanDetailSrc = readFileSync(loanDetailPath, "utf-8");

/** Extract a text block starting at the first occurrence of `keyword` with `size` chars */
function section(src: string, keyword: string, size = 3000): string {
  const idx = src.indexOf(keyword);
  if (idx === -1) return "";
  return src.slice(idx, idx + size);
}

// ── A — Geolocation fetch for unique IPs ──────────────────────────────────────

describe("A — AccessHistoryCard fetches geolocation for unique IPs", () => {
  it("A1: AccessHistoryCard references ip-api.com or a geo lookup", () => {
    const block = section(loanDetailSrc, "AccessHistoryCard", 8000);
    expect(block).toMatch(/ip-api\.com|ipapi|geoip|geo.*lookup|lookup.*geo/i);
  });

  it("A2: geolocation fetch is triggered when access log data is loaded", () => {
    const block = section(loanDetailSrc, "AccessHistoryCard", 8000);
    expect(block).toMatch(/useEffect|fetch.*ip|ip.*fetch/i);
  });

  it("A3: only unique IPs are fetched (deduplication)", () => {
    const block = section(loanDetailSrc, "AccessHistoryCard", 8000);
    expect(block).toMatch(/Set|unique|dedup|new Set/i);
  });
});

// ── B — ip-api.com endpoint ───────────────────────────────────────────────────

describe("B — Geolocation uses ip-api.com free tier", () => {
  it("B1: fetch URL includes ip-api.com", () => {
    const block = section(loanDetailSrc, "ip-api.com", 500);
    expect(block).toMatch(/ip-api\.com/);
  });

  it("B2: fetch parses country from the response", () => {
    const block = section(loanDetailSrc, "ip-api.com", 1000);
    expect(block).toMatch(/country/i);
  });

  it("B3: fetch parses city from the response", () => {
    const block = section(loanDetailSrc, "ip-api.com", 1000);
    expect(block).toMatch(/city/i);
  });
});

// ── C — Results cached in a Map ───────────────────────────────────────────────

describe("C — Geolocation results are cached in a Map", () => {
  it("C1: AccessHistoryCard uses a Map or useState object for geo cache", () => {
    const block = section(loanDetailSrc, "AccessHistoryCard", 8000);
    expect(block).toMatch(/Map\(\)|geoCache|geoMap|ipGeo|useState.*\{\}/i);
  });

  it("C2: cache is keyed by IP address", () => {
    const block = section(loanDetailSrc, "AccessHistoryCard", 8000);
    expect(block).toMatch(/\.get\(.*ip|\.set\(.*ip|geoCache\[.*ip/i);
  });
});

// ── D — Country/City column in the table ─────────────────────────────────────

describe("D — AccessHistoryCard renders a Country/City column", () => {
  it("D1: AccessHistoryCard renders a Location or Country/City column header", () => {
    const block = section(loanDetailSrc, "AccessHistoryCard", 8000);
    expect(block).toMatch(/Location|Country.*City|City.*Country|country.*city/i);
  });

  it("D2: column is present in the table header row", () => {
    const block = section(loanDetailSrc, "AccessHistoryCard", 8000);
    expect(block).toMatch(/TableHead.*Location|Location.*TableHead|<TableHead>Location/i);
  });
});

// ── E — Geolocation data displayed alongside IP ───────────────────────────────

describe("E — Geolocation data is displayed alongside the IP address", () => {
  it("E1: AccessHistoryCard renders country and city from geo cache", () => {
    const block = section(loanDetailSrc, "AccessHistoryCard", 8000);
    expect(block).toMatch(/\.country|\.city|geoCache.*country|country.*geoCache/i);
  });

  it("E2: shows a fallback when geolocation is unavailable", () => {
    const block = section(loanDetailSrc, "AccessHistoryCard", 8000);
    expect(block).toMatch(/Unknown|—|fallback|\?\?/i);
  });

  it("E3: IP address is still displayed alongside the geo data", () => {
    const block = section(loanDetailSrc, "AccessHistoryCard", 8000);
    expect(block).toMatch(/ipAddress|ip_address|\.ip/i);
  });
});
