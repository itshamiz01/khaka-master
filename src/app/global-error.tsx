"use client";

import { useEffect } from "react";
import { reportClientError, type ClientError } from "@/lib/client-report";

/**
 * The last line of defence: the root layout itself failed, so there is no header,
 * no footer, and possibly no stylesheet. Everything here is inline for that
 * reason — a broken stylesheet must not produce an unreadable page.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: ClientError;
  reset: () => void;
}) {
  useEffect(() => {
    reportClientError(error, "global");
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#FBF8F1",
          color: "#1C1A17",
          fontFamily: "Georgia, 'Times New Roman', serif",
          padding: "24px",
        }}
      >
        <main style={{ maxWidth: "32rem", textAlign: "center" }}>
          <p
            style={{
              fontFamily: "system-ui, sans-serif",
              fontSize: "10px",
              letterSpacing: "0.22em",
              textTransform: "uppercase",
              color: "#8A7F6D",
              margin: "0 0 12px",
            }}
          >
            Khaka Master
          </p>
          <h1 style={{ fontSize: "1.75rem", margin: "0 0 12px", fontWeight: 500 }}>
            The site could not start
          </h1>
          <p style={{ fontSize: "0.95rem", lineHeight: 1.6, color: "#4A453D", margin: "0 0 24px" }}>
            This is on us, not on you. Reload and the page should come back — your orders and
            saved designs are untouched.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              fontFamily: "system-ui, sans-serif",
              fontSize: "0.85rem",
              padding: "12px 22px",
              borderRadius: "999px",
              border: "1px solid #C8A04A",
              background: "#C8A04A",
              color: "#1C1A17",
              cursor: "pointer",
            }}
          >
            Reload the page
          </button>
        </main>
      </body>
    </html>
  );
}
