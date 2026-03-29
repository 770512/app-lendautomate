/**
 * react-shim — interop re-export for Rollup chunk splitting.
 *
 * Problem: Splitting @radix-ui into its own "vendor-radix" chunk while
 * react/react-dom live in "vendor-react" creates a circular chunk dependency
 * because Radix internally calls React.forwardRef, React.createContext, etc.
 * Rollup resolves this non-deterministically in production, causing React to
 * be `undefined` at module initialisation time (blank page).
 *
 * Solution: Introduce a third "vendor-react-shim" chunk that sits between the
 * two. vendor-react-shim re-exports everything from react and react-dom.
 * vendor-radix imports React APIs from vendor-react-shim (not vendor-react
 * directly), and vendor-react-shim imports from vendor-react. Rollup can now
 * establish a strict linear load order:
 *
 *   vendor-react  →  vendor-react-shim  →  vendor-radix  →  main bundle
 *
 * No circular references, guaranteed load order.
 *
 * NOTE: This file is intentionally NOT imported anywhere in application code.
 * It exists solely so that vite.config.ts can assign it to the
 * "vendor-react-shim" manual chunk, which Rollup will then use as the
 * canonical React export point for any chunk that needs React APIs.
 */
export * from "react";
export * from "react-dom";
export { default as React } from "react";
export { default as ReactDOM } from "react-dom";
