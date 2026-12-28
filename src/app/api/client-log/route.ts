import { NextResponse } from "next/server";
import { enforceRateLimit, clientIpKey } from "@/lib/rate-limit";
import { log, requestIdFrom, scrub } from "@/lib/log";

/**
 * Where the error boundaries report to (items 27 + 32).
 *
 * There is no third-party error tracker on this project — no account, no DSN, and
 * putting a browser SDK on the page would cost ~30 kB of JavaScript to answer a
 * question we can answer from our own logs. So the boundary POSTs a small JSON
 * report, this route validates it, and it lands in the same structured log stream
 * as everything else — queryable, and already carrying the request id.
 *
 * Treat everything here as hostile: it is an unauthenticated write endpoint.
 */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BODY_BYTES = 8192;
const MAX_MESSAGE = 500;
const MAX_STACK = 4000;

function asText(value: unknown, limit: number, { keepNewlines = false } = {}): string | undefined {
  if (typeof value !== "string") return undefined;
  const stripped = keepNewlines
    ? value.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ")
    : value.replace(/[\u0000-\u001f\u007f]/g, " ");
  return stripped.slice(0, limit);
}

export async function POST(request: Request) {
  const verdict = await enforceRateLimit(`client-log:${clientIpKey(request.headers)}`, 20, 60);
  if (!verdict.allowed) {
    return NextResponse.json({ ok: false }, { status: 429, headers: { "retry-after": "60" } });
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (raw.length > MAX_BODY_BYTES) {
    return NextResponse.json({ ok: false }, { status: 413 });
  }

  let payload: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    payload = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const message = asText(payload.message, MAX_MESSAGE);
  if (!message) return NextResponse.json({ ok: false }, { status: 400 });

  const path = asText(payload.path, 300);
  const stack = asText(payload.stack, MAX_STACK, { keepNewlines: true });

  log.error("client.error", {
    rid: requestIdFrom(request.headers),
    message,
    // Only the first frames: the useful part, without shipping a whole bundle.
    stack: stack?.split("\n").slice(0, 6).join("\n"),
    path: path?.startsWith("/") ? path : undefined,
    digest: asText(payload.digest, 64),
    ua: scrub(request.headers.get("user-agent") ?? undefined),
  });

  return new NextResponse(null, { status: 204, headers: { "cache-control": "no-store" } });
}
