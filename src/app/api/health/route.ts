import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createResilientFetch } from "@/lib/fetch-timeout";
import { log } from "@/lib/log";

/**
 * Item 31 — health check.
 *
 * `GET /api/health` answers two questions and nothing else:
 *   1. Is this deployment alive? (it answered at all)
 *   2. Can it reach its database? (one indexed read, 3 s deadline, no retries)
 *
 * 200 = ready to serve traffic. 503 = degraded. A monitor — or a person with
 * `curl` — can tell those apart without reading logs.
 *
 * What it deliberately does **not** return: environment values, table counts,
 * error strings from the database, or anything an attacker could use to map the
 * backend. The version string is the deployment's own id, which is already
 * printed in the page source's build metadata.
 */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const healthFetch = createResilientFetch({ timeoutMs: 3000, retries: 0 });

type Check = { ok: boolean; ms: number; reason?: string };

async function checkDatabase(): Promise<Check> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return { ok: false, ms: 0, reason: "not_configured" };

  const started = Date.now();
  try {
    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: healthFetch },
    });

    // head:true → no rows travel, only the status line. Cheap enough to run every
    // minute from a monitor without pretending to be traffic.
    const { error } = await supabase
      .from("categories")
      .select("id", { count: "exact", head: true })
      .limit(1);

    if (error) throw error;
    return { ok: true, ms: Date.now() - started };
  } catch (error) {
    // Logged for us, never echoed to the caller.
    log.warn("health.database", { err: String((error as Error)?.message ?? error).slice(0, 200) });
    return { ok: false, ms: Date.now() - started, reason: "unreachable" };
  }
}

/**
 * The probe must answer inside a monitor's own timeout, whatever the network is
 * doing. `checkDatabase` has a 3 s fetch deadline, but an abort cannot always be
 * honoured (a stalled DNS lookup, for instance), so the answer is raced against a
 * hard deadline rather than trusting the abort.
 */
const HARD_DEADLINE_MS = 3500;

function withDeadline(check: Promise<Check>): Promise<Check> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ ok: false, ms: HARD_DEADLINE_MS, reason: "timeout" }), HARD_DEADLINE_MS);
    // Do not hold the function open for the losing branch's timer.
    (timer as unknown as { unref?: () => void }).unref?.();
    check.then((result) => {
      clearTimeout(timer);
      resolve(result);
    }, (error: unknown) => {
      clearTimeout(timer);
      resolve({ ok: false, ms: 0, reason: "error" });
      log.warn("health.check_failed", { err: String(error).slice(0, 200) });
    });
  });
}

export async function GET() {
  const database = await withDeadline(checkDatabase());
  const healthy = database.ok;

  const body = {
    status: healthy ? "ok" : "degraded",
    service: "khaka-master",
    version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "dev",
    deployment: process.env.VERCEL_DEPLOYMENT_ID ?? null,
    region: process.env.VERCEL_REGION ?? null,
    checkedAt: new Date().toISOString(),
    checks: { database },
  };

  return NextResponse.json(body, {
    status: healthy ? 200 : 503,
    headers: {
      "cache-control": "no-store, max-age=0",
      // A monitor should wait before retrying a degraded probe, not hammer it.
      ...(healthy ? {} : { "retry-after": "30" }),
    },
  });
}
