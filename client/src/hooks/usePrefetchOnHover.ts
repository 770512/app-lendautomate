/**
 * usePrefetchOnHover
 *
 * Returns event handlers that inject a <link rel="prefetch"> for the given
 * chunk URL after the user has hovered for `delay` ms (default 300 ms).
 *
 * The prefetch is idempotent — if the <link> already exists in <head> it
 * won't be added again, and once the browser has cached the chunk the
 * network request is a no-op.
 *
 * Usage:
 *   const prefetch = usePrefetchOnHover('/chunks/LoanDetail-abc123.js');
 *   <TableRow {...prefetch} />
 */
import { useCallback, useRef } from "react";

const prefetched = new Set<string>();

function injectPrefetch(href: string) {
  if (prefetched.has(href)) return;
  prefetched.add(href);
  const link = document.createElement("link");
  link.rel = "prefetch";
  link.as = "script";
  link.href = href;
  document.head.appendChild(link);
}

/**
 * Resolves the chunk URL for a lazy-loaded module by matching the
 * module's display name against the Vite-generated asset manifest
 * embedded in the page (window.__VITE_MANIFEST__).
 *
 * Falls back to a glob scan of all <script> tags already loaded to find
 * a chunk whose name contains the given keyword.
 */
function resolveChunkUrl(keyword: string): string | null {
  // Try Vite manifest first (available after build with manifest: true)
  const manifest = (window as any).__VITE_MANIFEST__ as
    | Record<string, { file: string }>
    | undefined;
  if (manifest) {
    for (const [key, entry] of Object.entries(manifest)) {
      if (key.toLowerCase().includes(keyword.toLowerCase())) {
        return `/${entry.file}`;
      }
    }
  }

  // Fallback: scan modulepreload / prefetch links already in <head>
  const links = document.querySelectorAll<HTMLLinkElement>(
    'link[rel="modulepreload"], link[rel="prefetch"]'
  );
  for (const l of links) {
    if (l.href.toLowerCase().includes(keyword.toLowerCase())) {
      return l.href;
    }
  }

  // Last resort: scan loaded <script> tags
  const scripts = document.querySelectorAll<HTMLScriptElement>("script[src]");
  for (const s of scripts) {
    if (s.src.toLowerCase().includes(keyword.toLowerCase())) {
      return s.src;
    }
  }

  return null;
}

export function usePrefetchOnHover(
  chunkKeyword: string,
  delay = 300
): {
  onMouseEnter: () => void;
  onMouseLeave: () => void;
} {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onMouseEnter = useCallback(() => {
    timerRef.current = setTimeout(() => {
      const url = resolveChunkUrl(chunkKeyword);
      if (url) injectPrefetch(url);
    }, delay);
  }, [chunkKeyword, delay]);

  const onMouseLeave = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  return { onMouseEnter, onMouseLeave };
}
