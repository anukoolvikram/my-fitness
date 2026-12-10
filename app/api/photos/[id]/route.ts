import { and, eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { progressPhotos } from "@/lib/db/schema";
import { readImage } from "@/lib/storage";

/** Serves a progress photo only to the user who owns it. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { id } = await ctx.params;
  const photoId = Number(id);
  if (!Number.isInteger(photoId) || photoId <= 0) return new Response("Not found", { status: 404 });

  const [photo] = await db
    .select()
    .from(progressPhotos)
    .where(and(eq(progressPhotos.id, photoId), eq(progressPhotos.userId, user.id)));
  if (!photo) return new Response("Not found", { status: 404 });

  const image = await readImage(photo.imageUrl);
  if (!image) return new Response("Not found", { status: 404 });

  return new Response(image.body, {
    headers: {
      "Content-Type": image.contentType,
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
