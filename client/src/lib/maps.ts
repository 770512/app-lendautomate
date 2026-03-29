/**
 * lib/maps.ts — Centralised Google Maps JavaScript API loader.
 *
 * Guarantees the Maps script is injected at most once per page lifetime,
 * regardless of how many components import and call `loadMapScript()`.
 *
 * Usage:
 *   import { loadMapScript } from "@/lib/maps";
 *   await loadMapScript();
 *   // window.google.maps is now available
 */

const FORGE_BASE_URL =
  (import.meta.env.VITE_FRONTEND_FORGE_API_URL as string | undefined) ||
  "https://forge.butterfly-effect.dev";
const API_KEY = import.meta.env.VITE_FRONTEND_FORGE_API_KEY as string;
const MAPS_PROXY_URL = `${FORGE_BASE_URL}/v1/maps/proxy`;

// Module-level singleton — shared across every import of this module.
let _mapsLoadPromise: Promise<void> | null = null;

/**
 * Load the Google Maps JavaScript API exactly once.
 * Subsequent calls return the same in-flight or already-resolved promise.
 */
export function loadMapScript(): Promise<void> {
  // Already loaded — resolve immediately.
  if (typeof window !== "undefined" && window.google?.maps) {
    return Promise.resolve();
  }

  // A load is already in-flight — reuse it.
  if (_mapsLoadPromise) {
    return _mapsLoadPromise;
  }

  // A <script> tag may already exist in the DOM (e.g. from a previous HMR cycle
  // or React Strict Mode double-invoke) — attach to it instead of adding another.
  const existing = document.querySelector(
    `script[src*="maps/api/js"]`
  ) as HTMLScriptElement | null;

  if (existing) {
    _mapsLoadPromise = new Promise<void>((resolve) => {
      if (window.google?.maps) {
        resolve();
      } else {
        existing.addEventListener("load", () => resolve(), { once: true });
      }
    });
    return _mapsLoadPromise;
  }

  // First load — create and inject the script tag.
  _mapsLoadPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `${MAPS_PROXY_URL}/maps/api/js?key=${API_KEY}&v=weekly&libraries=marker,places,geocoding,geometry`;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.onload = () => resolve();
    script.onerror = () => {
      _mapsLoadPromise = null; // allow retry on next mount
      console.error("[maps] Failed to load Google Maps script");
      reject(new Error("Google Maps script failed to load"));
    };
    document.head.appendChild(script);
  });

  return _mapsLoadPromise;
}
