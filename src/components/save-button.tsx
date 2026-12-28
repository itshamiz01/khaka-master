"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Heart } from "lucide-react";
import clsx from "clsx";
import { toggleFavorite } from "@/app/actions";

/**
 * Wishlist toggle with optimistic UI.
 *
 * The heart flips the instant it is tapped — `useOptimistic` paints the expected
 * state inside the transition, so the button never feels dead on a 4G phone.
 * When the server answers, the confirmed value replaces the guess. If the call
 * fails the optimistic value is discarded automatically (the transition ends
 * without a state update) and the person is told, in words, what happened.
 */
export function SaveButton({ designId, initiallySaved }: { designId: string; initiallySaved: boolean }) {
  const [saved, setSaved] = useState(initiallySaved);
  const [optimisticSaved, setOptimisticSaved] = useOptimistic(saved);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const onClick = () => {
    startTransition(async () => {
      setOptimisticSaved(!optimisticSaved);
      setMessage(null);

      const result = await toggleFavorite(designId);

      if (result.ok) {
        setSaved(Boolean(result.saved));
        setMessage(result.saved ? "Saved to your wishlist" : "Removed from wishlist");
      } else {
        // Optimistic value is already rolled back by React; explain the revert.
        setMessage(result.error ?? "Could not save — check your connection and try again.");
        return;
      }

      setTimeout(() => setMessage(null), 2600);
    });
  };

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        aria-pressed={optimisticSaved}
        aria-busy={pending}
        onClick={onClick}
        className={clsx("btn-ghost gap-2 transition-transform active:scale-95", optimisticSaved && "border-gold text-gold-dark")}
      >
        <Heart
          className={clsx("h-4 w-4 transition-colors", optimisticSaved && "fill-gold text-gold")}
          aria-hidden
        />
        {optimisticSaved ? "Saved" : "Save"}
      </button>

      {/* Reserved height stops the page shifting when the message appears. */}
      <span aria-live="polite" className="min-h-4 text-xs text-muted">
        {message}
      </span>
    </div>
  );
}
