"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ensureUser } from "@/lib/db/defaults";
import { isValidTimezone, TZ_COOKIE } from "@/lib/utils/dates";
import { findConfiguredUser, passwordFingerprint, passwordMatches } from "./config";
import { clearFailures, lockedFor, recordFailure } from "./rate-limit";
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions } from "./session";

export type LoginState = { error?: string; username?: string };

const loginSchema = z.object({
  username: z.string().trim().min(1, "Enter your username").max(50),
  password: z.string().min(1, "Enter your password").max(200),
  timezone: z.string().max(64).optional(),
  next: z.string().max(200).optional(),
});

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    username: formData.get("username"),
    password: formData.get("password"),
    timezone: formData.get("timezone") || undefined,
    next: formData.get("next") || undefined,
  });
  const username = String(formData.get("username") ?? "").slice(0, 50);
  if (!parsed.success) return { error: parsed.error.issues[0].message, username };

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  const keys = [
    { key: `user:${parsed.data.username.toLowerCase()}|ip:${ip}`, max: 5 },
    { key: `ip:${ip}`, max: 20 },
  ];

  const wait = lockedFor(keys);
  if (wait > 0) {
    return {
      error: `Too many failed attempts. Try again in ${Math.ceil(wait / 60)} minute(s).`,
      username,
    };
  }

  const user = findConfiguredUser(parsed.data.username);
  // Always run a comparison so timing doesn't reveal whether the username exists.
  const ok = passwordMatches(parsed.data.password, user?.password ?? "\0invalid\0") && !!user;
  if (!ok || !user) {
    recordFailure(keys);
    return { error: "Invalid username or password.", username };
  }
  clearFailures(keys);

  await ensureUser(user.username, user.name);

  const jar = await cookies();
  jar.set(SESSION_COOKIE, createSessionToken(user.username, passwordFingerprint(user)), sessionCookieOptions);
  if (isValidTimezone(parsed.data.timezone)) {
    jar.set(TZ_COOKIE, parsed.data.timezone, { ...sessionCookieOptions, httpOnly: false });
  }

  const next = parsed.data.next;
  redirect(next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
}

export async function logoutAction() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  redirect("/login");
}
