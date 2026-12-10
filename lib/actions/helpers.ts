import "server-only";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActionUser, UnauthorizedError, type CurrentUser } from "@/lib/auth";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/**
 * Wraps a Server Action body: resolves the signed-in user (never trusting a
 * client-supplied user ID), validates input with Zod, and turns errors into
 * a friendly `{ ok: false, error }` result instead of a crashed page.
 */
export async function run<S extends z.ZodType, T>(
  schema: S,
  input: unknown,
  fn: (user: CurrentUser, data: z.infer<S>) => Promise<T>,
  options: { revalidate?: boolean } = { revalidate: true },
): Promise<ActionResult<T>> {
  try {
    const user = await requireActionUser();
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = issue.path.length ? `${issue.path.join(".")}: ` : "";
      return { ok: false, error: `${field}${issue.message}` };
    }
    const data = await fn(user, parsed.data);
    if (options.revalidate !== false) revalidatePath("/", "layout");
    return { ok: true, data };
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return { ok: false, error: "Your session has expired. Please log in again." };
    }
    if (err instanceof UserError) return { ok: false, error: err.message };
    console.error(err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

/** An expected, user-facing error (e.g. "not found"). */
export class UserError extends Error {}
