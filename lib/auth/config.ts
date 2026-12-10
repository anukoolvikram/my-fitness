import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const usersSchema = z.array(
  z.object({
    username: z.string().trim().min(1).max(50),
    password: z.string().min(1),
    name: z.string().trim().min(1).max(80).optional(),
  }),
);

export type ConfiguredUser = { username: string; password: string; name: string };

let cached: { raw: string; users: ConfiguredUser[] } | null = null;

/** Reads APP_USERS_JSON. Usernames are case-insensitive. */
export function getConfiguredUsers(): ConfiguredUser[] {
  const raw = process.env.APP_USERS_JSON ?? "";
  if (cached?.raw === raw) return cached.users;
  let parsed: unknown;
  try {
    // Allow the value to be wrapped in single quotes (common in .env files).
    parsed = JSON.parse(raw.trim().replace(/^'([\s\S]*)'$/, "$1"));
  } catch {
    throw new Error("APP_USERS_JSON is missing or not valid JSON");
  }
  const users = usersSchema.parse(parsed).map((u) => ({
    username: u.username.toLowerCase(),
    password: u.password,
    name: u.name ?? u.username,
  }));
  cached = { raw, users };
  return users;
}

export function findConfiguredUser(username: string) {
  const name = username.trim().toLowerCase();
  return getConfiguredUsers().find((u) => u.username === name);
}

const sha256 = (value: string) => createHash("sha256").update(value).digest();

/** Constant-time password comparison (hashing first equalises lengths). */
export function passwordMatches(input: string, expected: string) {
  return timingSafeEqual(sha256(input), sha256(expected));
}

/**
 * A short fingerprint of the user's configured password, embedded in the session.
 * Changing a password in APP_USERS_JSON therefore logs that user out everywhere.
 */
export function passwordFingerprint(user: ConfiguredUser) {
  return createHash("sha256")
    .update(`${user.username}:${user.password}:${getSessionSecret()}`)
    .digest("base64url")
    .slice(0, 16);
}

export function getSessionSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must be set and at least 32 characters long");
  }
  return secret;
}
