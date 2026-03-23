import { createTRPCReact } from "@trpc/react-query";
import { httpBatchLink, retryLink } from "@trpc/client";
import superjson from "superjson";
import type { AppRouter } from "../../../server/routers";

export const trpc = createTRPCReact<AppRouter>();

/**
 * Determines whether a tRPC error is a transient DB connection reset that
 * should be retried automatically (ECONNRESET / pool restart after hibernation).
 */
function isTransientDbError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const msg: string = (error as { message?: string }).message ?? "";
  return (
    msg.includes("ECONNRESET") ||
    msg.includes("PROTOCOL_CONNECTION_LOST") ||
    msg.includes("Server temporarily unavailable") ||
    msg.includes("ETIMEDOUT")
  );
}

export function createTRPCClient() {
  return trpc.createClient({
    links: [
      // Retry once on transient DB connection resets (ECONNRESET after sandbox hibernation).
      // The 500ms delay gives the server pool time to reset before we retry.
      retryLink({
        retry(opts) {
          // opts.attempts = number of attempts made so far (1 = first failure).
          // Only retry once, only for transient DB connection errors.
          return opts.attempts <= 1 && isTransientDbError(opts.error);
        },
        retryDelayMs: () => 500,
      }),
      httpBatchLink({
        url: "/api/trpc",
        transformer: superjson,
        headers() {
          const token = localStorage.getItem("ma_access_token");
          return token ? { Authorization: `Bearer ${token}` } : {};
        },
      }),
    ],
  });
}
