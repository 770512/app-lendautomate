import { createHash, randomBytes, timingSafeEqual } from "crypto";
import { SignJWT, jwtVerify } from "jose";
import { ENV } from "./_core/env";

const ACCESS_TOKEN_EXPIRY = "7d"; // Extended from 15m — refresh token handles revocation
const REFRESH_TOKEN_EXPIRY_DAYS = 30;

function getJwtSecret() {
  return new TextEncoder().encode(ENV.cookieSecret);
}

// ─────────────────────────────────────────────
// JWT TOKENS
// ─────────────────────────────────────────────

export interface AccessTokenPayload {
  sub: string; // user id
  email: string;
  tenantId: number | null;
  role: string;
  type: "access";
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string; // unique token id
  type: "refresh";
}

export async function signAccessToken(payload: Omit<AccessTokenPayload, "type">): Promise<string> {
  return new SignJWT({ ...payload, type: "access" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(ACCESS_TOKEN_EXPIRY)
    .sign(getJwtSecret());
}

export async function signRefreshToken(userId: string, jti: string): Promise<string> {
  return new SignJWT({ sub: userId, jti, type: "refresh" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${REFRESH_TOKEN_EXPIRY_DAYS}d`)
    .sign(getJwtSecret());
}

export async function verifyAccessToken(token: string): Promise<AccessTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (payload.type !== "access") return null;
    return payload as unknown as AccessTokenPayload;
  } catch {
    return null;
  }
}

export async function verifyRefreshToken(token: string): Promise<RefreshTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (payload.type !== "refresh") return null;
    return payload as unknown as RefreshTokenPayload;
  } catch {
    return null;
  }
}

export function getRefreshTokenExpiry(): Date {
  const d = new Date();
  d.setDate(d.getDate() + REFRESH_TOKEN_EXPIRY_DAYS);
  return d;
}

// ─────────────────────────────────────────────
// PASSWORD HASHING (using crypto - no bcrypt needed)
// ─────────────────────────────────────────────

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = createHash("sha256").update(salt + password).digest("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [salt, hash] = stored.split(":");
    if (!salt || !hash) return false;
    const computed = createHash("sha256").update(salt + password).digest("hex");
    return timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(computed, "hex"));
  } catch {
    return false;
  }
}

// ─────────────────────────────────────────────
// REFRESH TOKEN HASH (for storage)
// ─────────────────────────────────────────────

export function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generateJti(): string {
  return randomBytes(32).toString("hex");
}
