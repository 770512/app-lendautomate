import { useState, useEffect } from "react";

/**
 * useDebounce — returns a debounced copy of `value` that only updates
 * after `delay` ms of silence.  Used to throttle server queries while
 * the user is still typing.
 *
 * @param value  The live value to debounce
 * @param delay  Debounce delay in milliseconds (default 300)
 */
export function useDebounce<T>(value: T, delay = 300): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
}
