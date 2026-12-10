import "server-only";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/db";
import { ensureUser } from "@/lib/db/defaults";
import { users } from "@/lib/db/schema";
import { isValidTimezone, localDate, TZ_COOKIE } from "@/lib/utils/dates";
import { findConfiguredUser, passwordFingerprint } from "./config";
import { SESSION_COOKIE, verifySessionToken } from "./session";

export type CurrentUser = {
  id: number;
  username: string;
  displayName: string;
  timezone: string;
  /** Today's date (YYYY-MM-DD) in the user's timezone. */
  today: string;
};

/**
 * The Data Access Layer entry point. Verifies the signed session cookie,
 * checks the user still exists in APP_USERS_JSON, and resolves the DB user.
 * Every protected page and Server Action derives the user ID from here —
 * never from client input.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const jar = await cookies();
  const session = verifySessionToken(jar.get(SESSION_COOKIE)?.value);
  if (!session) return null;

  const configured = findConfiguredUser(session.u);
  if (!configured || passwordFingerprint(configured) !== session.pv) return null;

  let [user] = await db.select().from(users).where(eq(users.username, configured.username));
  if (!user) user = await ensureUser(configured.username, configured.name);

  const tzCookie = jar.get(TZ_COOKIE)?.value;
  const fallback = process.env.DEFAULT_TIMEZONE;
  const timezone = isValidTimezone(tzCookie)
    ? tzCookie
    : isValidTimezone(fallback)
      ? fallback
      : "UTC";

  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    timezone,
    today: localDate(timezone),
  };
});

/** For pages: redirects to /login when not signed in. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export class UnauthorizedError extends Error {
  constructor() {
    super("Not signed in");
  }
}

/** For Server Actions / Route Handlers: throws instead of redirecting. */
export async function requireActionUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new UnauthorizedError();
  return user;
}
