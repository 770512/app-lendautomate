import { trpc } from "@/lib/trpc";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink, TRPCClientError } from "@trpc/client";
import { createRoot } from "react-dom/client";
import superjson from "superjson";
import { RealtimeNotificationProvider } from "@/contexts/RealtimeNotificationContext";
import { HelpProvider } from "@/contexts/HelpContext";
import { RootErrorBoundary } from "@/components/RootErrorBoundary";
import { ContextErrorBoundary } from "@/components/ContextErrorBoundary";
import App from "./App";
import "./index.css";

// ─── Token refresh helper ─────────────────────────────────────────────────────
// Automatically refreshes the JWT access token when it expires (15 min TTL).
// Uses the stored refresh token to get a new access token silently.

let isRefreshing = false;
let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = localStorage.getItem("ma_refresh_token");
  if (!refreshToken) return null;

  try {
    const res = await fetch("/api/trpc/auth.refreshToken?batch=1", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ "0": { json: { refreshToken } } }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const newToken: string | undefined = data?.[0]?.result?.data?.json?.accessToken;
    if (newToken) {
      localStorage.setItem("ma_access_token", newToken);
      return newToken;
    }
    return null;
  } catch {
    return null;
  }
}

async function getValidToken(): Promise<string | null> {
  const token = localStorage.getItem("ma_access_token");
  if (!token) return null;

  // Decode JWT payload to check expiry (no verification needed client-side)
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    const expiresAt = (payload.exp ?? 0) * 1000;
    const nowWithBuffer = Date.now() + 60_000; // refresh 60s before expiry

    if (expiresAt > nowWithBuffer) return token; // still valid

    // Token is expired or about to expire — refresh it
    if (!isRefreshing) {
      isRefreshing = true;
      refreshPromise = refreshAccessToken().finally(() => {
        isRefreshing = false;
        refreshPromise = null;
      });
    }
    return await (refreshPromise ?? refreshAccessToken());
  } catch {
    return token; // If decode fails, just use the token as-is
  }
}

// ─── Query client ─────────────────────────────────────────────────────────────

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
    mutations: { retry: 0 },
  },
});

// Log errors globally
queryClient.getQueryCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const err = event.query.state.error;
    if (err instanceof TRPCClientError && err.data?.code === "UNAUTHORIZED") {
      // Token expired and refresh failed — clear stale tokens
      const hasRefreshToken = !!localStorage.getItem("ma_refresh_token");
      if (!hasRefreshToken) {
        localStorage.removeItem("ma_access_token");
        localStorage.removeItem("ma_local_user");
      }
    } else {
      console.error("[API Query Error]", err);
    }
  }
});

queryClient.getMutationCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    console.error("[API Mutation Error]", event.mutation.state.error);
  }
});

// ─── tRPC client ──────────────────────────────────────────────────────────────

const trpcClient = trpc.createClient({
  links: [
    httpBatchLink({
      url: "/api/trpc",
      transformer: superjson,
      async headers() {
        // Proactively refresh the token before it expires
        const token = await getValidToken();
        return {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        };
      },
      fetch(input, init) {
        return globalThis.fetch(input, {
          ...(init ?? {}),
          credentials: "include",
        }).then(async (res) => {
          // Guard against HTML error pages (e.g. Vite 404 during hot-reload)
          // being returned for /api/trpc requests, which causes a JSON parse error.
          const contentType = res.headers.get("content-type") ?? "";
          if (!contentType.includes("application/json") && !contentType.includes("text/plain")) {
            const text = await res.text();
            if (text.trim().startsWith("<")) {
              return new Response(
                JSON.stringify([{ error: { json: { message: "Server temporarily unavailable. Please refresh.", code: -32000, data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 503 } } } }]),
                { status: 503, headers: { "Content-Type": "application/json" } }
              );
            }
          }
          return res;
        });
      },
    }),
  ],
});

createRoot(document.getElementById("root")!).render(
  <RootErrorBoundary>
    <ContextErrorBoundary>
      <trpc.Provider client={trpcClient} queryClient={queryClient}>
        <QueryClientProvider client={queryClient}>
          <RealtimeNotificationProvider>
            <HelpProvider>
              <App />
            </HelpProvider>
          </RealtimeNotificationProvider>
        </QueryClientProvider>
      </trpc.Provider>
    </ContextErrorBoundary>
  </RootErrorBoundary>
);
