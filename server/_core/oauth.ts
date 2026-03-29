import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import type { Express, Request, Response } from "express";
import * as db from "../db";
import { stampTenantActivity } from "../db";
import { getSessionCookieOptions } from "./cookies";
import { sdk } from "./sdk";

function getQueryParam(req: Request, key: string): string | undefined {
  const value = req.query[key];
  return typeof value === "string" ? value : undefined;
}

/** Derive a URL-safe subdomain slug from an email or display name. */
function toSubdomain(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/@.*$/, "")           // strip domain part if email
    .replace(/[^a-z0-9]/g, "-")   // replace non-alphanumeric with dash
    .replace(/^-+|-+$/g, "")      // trim leading/trailing dashes
    .slice(0, 60) || "org";
}

/** Ensure a subdomain is unique by appending a numeric suffix when needed. */
async function uniqueSubdomain(base: string): Promise<string> {
  let candidate = base;
  let attempt = 0;
  while (await db.getTenantBySubdomain(candidate)) {
    attempt++;
    candidate = `${base}-${attempt}`;
  }
  return candidate;
}

export function registerOAuthRoutes(app: Express) {
  app.get("/api/oauth/callback", async (req: Request, res: Response) => {
    const code = getQueryParam(req, "code");
    const state = getQueryParam(req, "state");

    if (!code || !state) {
      res.status(400).json({ error: "code and state are required" });
      return;
    }

    try {
      const tokenResponse = await sdk.exchangeCodeForToken(code, state);
      const userInfo = await sdk.getUserInfo(tokenResponse.accessToken);

      if (!userInfo.openId) {
        res.status(400).json({ error: "openId missing from user info" });
        return;
      }

      // Upsert the user record first (without touching tenantId)
      await db.upsertUser({
        openId: userInfo.openId,
        name: userInfo.name || null,
        email: userInfo.email ?? null,
        loginMethod: userInfo.loginMethod ?? userInfo.platform ?? null,
        lastSignedIn: new Date(),
      });

      // Auto-provision a tenant on first OAuth login (when tenantId is still null)
      const existingUser = await db.getUserByOpenId(userInfo.openId);
      if (existingUser && !existingUser.tenantId) {
        // First check if another user with the same email already has a tenant (e.g. email/password account)
        const emailMatch = userInfo.email ? await db.getUserByEmail(userInfo.email) : null;
        const existingTenantId = emailMatch && emailMatch.openId !== userInfo.openId ? emailMatch.tenantId : null;
        if (existingTenantId) {
          // Reuse the existing tenant instead of creating a duplicate
          await db.upsertUser({ openId: userInfo.openId, tenantId: existingTenantId, role: emailMatch!.role as any, status: "active" });
        } else {
        // Ensure system roles/permissions are seeded
        await db.seedSystemRolesAndPermissions();

        const displayName = userInfo.name || (userInfo.email ? userInfo.email.split("@")[0] : "User");
        const tenantName = `${displayName}'s Organization`;
        const baseSlug = toSubdomain(userInfo.email ?? userInfo.name ?? userInfo.openId);
        const subdomain = await uniqueSubdomain(baseSlug);

        const tenantId = await db.createTenant({
          name: tenantName,
          subdomain,
          country: "US",
          currency: "USD",
          status: "active",
        });

        // Seed default product configs for the new tenant
        for (const productType of ["bridge", "construction", "rehab", "commercial"] as const) {
          await db.upsertProductConfig(tenantId, productType, {
            isEnabled: true,
            defaultRate:
              productType === "bridge" ? "9.000" :
              productType === "construction" ? "10.000" :
              productType === "rehab" ? "9.500" : "8.500",
            defaultTermMonths:
              productType === "bridge" ? 12 :
              productType === "construction" ? 18 :
              productType === "rehab" ? 12 : 60,
            maxLtv:
              productType === "bridge" ? "75.00" :
              productType === "construction" ? "70.00" :
              productType === "rehab" ? "70.00" : "65.00",
          });
        }

         // Assign tenant and promote to admin
        await db.upsertUser({
          openId: userInfo.openId,
          tenantId,
          role: "admin",
          status: "active",
        });
        } // end else (new tenant)
      } // end if (!existingUser.tenantId)
      const sessionToken = await sdk.createSessionToken(userInfo.openId, {
        name: userInfo.name || "",
        expiresInMs: ONE_YEAR_MS,
      });

      // Stamp lastActiveAt on every successful login so Tenant Directory stays current
      const loggedInUser = await db.getUserByOpenId(userInfo.openId);
      if (loggedInUser?.tenantId) {
        void stampTenantActivity(loggedInUser.tenantId);
      }

      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });

      res.redirect(302, "/");
    } catch (error) {
      console.error("[OAuth] Callback failed", error);
      res.status(500).json({ error: "OAuth callback failed" });
    }
  });
}
