import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, get, put } from "@vercel/blob";

/**
 * Progress photo storage. Photos are private:
 *  - In production, set BLOB_READ_WRITE_TOKEN to use a *private* Vercel Blob store.
 *  - Without it (local development), files go to ./.data/uploads.
 * Either way, images are only served through /api/photos/[id], which checks ownership.
 * Only the storage key is stored in Postgres, never the image bytes.
 */
const blobEnabled = () => !!process.env.BLOB_READ_WRITE_TOKEN;
const LOCAL_DIR = path.join(process.cwd(), ".data", "uploads");

export const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export async function saveImage(userId: number, file: File): Promise<string> {
  const ext = ALLOWED_IMAGE_TYPES[file.type];
  if (!ext) throw new Error("Unsupported image type");
  const name = `${randomUUID()}.${ext}`;

  if (blobEnabled()) {
    const blob = await put(`progress/${userId}/${name}`, file, {
      access: "private",
      contentType: file.type,
    });
    return blob.pathname;
  }
  if (process.env.VERCEL) {
    throw new Error("Photo storage is not configured: set BLOB_READ_WRITE_TOKEN");
  }
  await mkdir(path.join(LOCAL_DIR, String(userId)), { recursive: true });
  await writeFile(path.join(LOCAL_DIR, String(userId), name), Buffer.from(await file.arrayBuffer()));
  return `local:${userId}/${name}`;
}

export async function readImage(key: string): Promise<{ body: BodyInit; contentType: string } | null> {
  if (key.startsWith("local:")) {
    const rel = key.slice("local:".length);
    const full = path.join(LOCAL_DIR, rel);
    if (!full.startsWith(LOCAL_DIR + path.sep)) return null;
    try {
      const data = await readFile(full);
      const ext = path.extname(full).slice(1);
      const type = Object.entries(ALLOWED_IMAGE_TYPES).find(([, e]) => e === ext)?.[0] ?? "application/octet-stream";
      return { body: new Uint8Array(data), contentType: type };
    } catch {
      return null;
    }
  }
  const res = await get(key, { access: "private" });
  if (!res || res.statusCode !== 200) return null;
  return { body: res.stream, contentType: res.blob.contentType || "image/jpeg" };
}

export async function deleteImage(key: string) {
  try {
    if (key.startsWith("local:")) {
      const full = path.join(LOCAL_DIR, key.slice("local:".length));
      if (full.startsWith(LOCAL_DIR + path.sep)) await unlink(full);
    } else {
      await del(key);
    }
  } catch (err) {
    console.error("Failed to delete image", err);
  }
}
