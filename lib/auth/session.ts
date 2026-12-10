import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { getSessionSecret } from "./config";

export const SESSION_COOKIE = "fit_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

type SessionPayload = {
  u: string; // username
  pv: string; // password fingerprint
  exp: number; // unix seconds
};

const sign = (data: string) =>
  createHmac("sha256", getSessionSecret()).update(data).digest("base64url");

/** Token format: base64url(JSON payload) + "." + HMAC-SHA256 signature. */
export function createSessionToken(username: string, passwordFingerprint: string) {
  const payload: SessionPayload = {
    u: username,
    pv: passwordFingerprint,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;

  const expected = Buffer.from(sign(body));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as SessionPayload;
    if (typeof payload.u !== "string" || typeof payload.exp !== "number") return null;
    if (payload.exp < Date.now() / 1000) return null;
    return payload;
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_MAX_AGE,
};
