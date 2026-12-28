"use client";

import { useState, useTransition } from "react";
import { Heart } from "lucide-react";
import { toggleFavorite } from "@/app/actions";
import clsx from "clsx";

export function SaveButton({ designId, initiallySaved }: { designId: string; initiallySaved: boolean }) {
  const [saved, setSaved] = useState(initiallySaved);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        aria-pressed={saved}
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await toggleFavorite(designId);
            if (result.ok) {
              setSaved(Boolean(result.saved));
              setMessage(result.saved ? "Saved to your wishlist" : "Removed from wishlist");
            } else {
              setMessage(result.error ?? "Could not save");
            }
            setTimeout(() => setMessage(null), 2600);
          })
        }
        className={clsx("btn-ghost gap-2", saved && "border-gold text-gold-dark")}
      >
        <Heart className={clsx("h-4 w-4", saved && "fill-gold text-gold")} aria-hidden />
        {saved ? "Saved" : "Save"}
      </button>
      <span aria-live="polite" className="min-h-4 text-xs text-muted">
        {message}
      </span>
    </div>
  );
}
