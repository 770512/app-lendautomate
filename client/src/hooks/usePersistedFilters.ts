/**
 * usePersistedFilters — persist filter state to localStorage.
 *
 * Usage:
 *   const [filters, setFilters] = usePersistedFilters("loans", {
 *     status: "all",
 *     search: "",
 *   });
 *
 * The hook reads the stored value on first render and writes back on every
 * change, so officers return to the same filtered view after navigating away.
 */
import { useState, useEffect, useCallback } from "react";

const PREFIX = "la_filters_";

export function usePersistedFilters<T extends Record<string, unknown>>(
  pageKey: string,
  defaults: T
): [T, (updater: Partial<T> | ((prev: T) => T)) => void, () => void] {
  const storageKey = PREFIX + pageKey;

  const readStorage = (): T => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as Partial<T>;
      // Merge with defaults so new fields added later don't break
      return { ...defaults, ...parsed };
    } catch {
      return defaults;
    }
  };

  const [filters, setFiltersState] = useState<T>(readStorage);

  // Persist on every change
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(filters));
    } catch {
      // storage quota exceeded — silently ignore
    }
  }, [storageKey, filters]);

  const setFilters = useCallback(
    (updater: Partial<T> | ((prev: T) => T)) => {
      setFiltersState((prev) => {
        if (typeof updater === "function") return updater(prev);
        return { ...prev, ...updater };
      });
    },
    []
  );

  const resetFilters = useCallback(() => {
    setFiltersState(defaults);
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  }, [storageKey, defaults]);

  return [filters, setFilters, resetFilters];
}
