"use client";

import { useFormStatus } from "react-dom";
import { Loader2, Save } from "lucide-react";

/** Submit button with its own pending state, so a slow save cannot be double-fired. */
export function RateCardForm() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn-primary disabled:opacity-60">
      {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
      {pending ? "Saving…" : "Save rate card"}
    </button>
  );
}
