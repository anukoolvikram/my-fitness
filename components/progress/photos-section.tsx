"use client";

import { Camera, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { Panel, PanelTitle } from "@/components/shared/panel";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { deletePhoto, uploadPhoto } from "@/lib/actions/progress";
import { formatShortDate } from "@/lib/utils/dates";

type Photo = { id: number; notes: string | null; takenOn: string };

export function PhotosSection({ photos, today }: { photos: Photo[]; today: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Photo | null>(null);
  const [pending, start] = useTransition();

  return (
    <Panel>
      <PanelTitle icon={Camera}>Progress photos</PanelTitle>
      <form
        ref={formRef}
        action={(fd) =>
          start(async () => {
            const res = await uploadPhoto(fd);
            if (res.ok) {
              toast.success("Photo uploaded");
              formRef.current?.reset();
              setFileName(null);
            } else toast.error(res.error);
          })
        }
        className="mb-4 grid gap-2 sm:grid-cols-[auto_auto_1fr_auto]"
      >
        <label className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-input px-3 text-sm text-muted-foreground transition-colors hover:border-primary/60 hover:text-foreground">
          <ImagePlus className="size-4" />
          <span className="max-w-40 truncate">{fileName ?? "Choose photo"}</span>
          <input
            type="file"
            name="photo"
            accept="image/jpeg,image/png,image/webp,image/heic"
            required
            className="sr-only"
            onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)}
          />
        </label>
        <Input type="date" name="date" defaultValue={today} max={today} required className="h-10 sm:w-40" aria-label="Photo date" />
        <Input name="notes" placeholder="Notes (optional)" maxLength={300} className="h-10" />
        <Button type="submit" disabled={pending || !fileName} className="h-10">
          {pending && <Loader2 className="animate-spin" />}
          Upload
        </Button>
      </form>

      {photos.length ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {photos.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setViewing(p)}
              className="group relative aspect-[3/4] overflow-hidden rounded-xl bg-muted"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- private, auth-checked route */}
              <img src={`/api/photos/${p.id}`} alt={`Progress photo ${p.takenOn}`} loading="lazy" className="size-full object-cover transition-transform group-hover:scale-105" />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 pt-6 pb-1.5 text-left text-[11px] font-medium">
                {formatShortDate(p.takenOn)}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Photos are private to you. Same lighting and pose each time makes comparisons easier.</p>
      )}

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="sm:max-w-lg">
          {viewing && (
            <>
              <DialogTitle>{formatShortDate(viewing.takenOn)}</DialogTitle>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/photos/${viewing.id}`} alt="Progress photo" className="max-h-[65dvh] w-full rounded-xl object-contain" />
              {viewing.notes && <p className="text-sm text-muted-foreground">{viewing.notes}</p>}
              <ConfirmButton
                title="Delete this photo?"
                description="The image file will be permanently removed."
                onConfirm={async () => {
                  const res = await deletePhoto({ id: viewing.id });
                  if (res.ok) {
                    toast.success("Photo deleted");
                    setViewing(null);
                  } else toast.error(res.error);
                }}
              >
                <Button variant="ghost" className="text-destructive hover:text-destructive">
                  <Trash2 /> Delete photo
                </Button>
              </ConfirmButton>
            </>
          )}
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
