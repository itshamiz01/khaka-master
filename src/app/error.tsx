"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { reportClientError, type ClientError } from "@/lib/client-report";

/**
 * Item 27 in the browser: when a page throws, the person sees a real screen with a
 * way forward, and the failure is reported to our own log stream with the same
 * shape as every server-side error.
 *
 * The wording matters. "Something went wrong" tells nobody anything, so the copy
 * says what happened to *their* data (nothing), and offers the two actions that
 * actually help: retry the render, or go somewhere that works.
 */
export default function ErrorBoundary({
  error,
  reset,
}: {
  error: ClientError;
  reset: () => void;
}) {
  useEffect(() => {
    reportClientError(error, "boundary");
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-6 py-16 text-center">
      <AlertTriangle className="h-7 w-7 text-gold-dark" aria-hidden />
      <h1 className="mt-4 font-display text-2xl text-ink">This page could not load</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-graphite">
        Nothing you have saved or ordered is affected. The screen you asked for hit an error —
        try it once more, and if it keeps happening, come back in a few minutes.
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
        <button type="button" onClick={reset} className="btn-primary">
          <RotateCcw className="h-4 w-4" aria-hidden />
          Try again
        </button>
        <Link href="/designs" className="btn-ghost">
          <Home className="h-4 w-4" aria-hidden />
          Browse designs
        </Link>
      </div>

      {error.digest ? (
        <p className="mt-6 font-mono text-[11px] text-muted">Reference: {error.digest}</p>
      ) : null}
    </div>
  );
}
