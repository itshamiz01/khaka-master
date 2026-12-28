/**
 * Item 28 — tracing.
 *
 * One OpenTelemetry pipeline covers the whole app: Next's own server spans (route
 * handlers, server actions, rendering) plus the outgoing Supabase `fetch` calls,
 * which appear as client spans because we hand our own `fetch` to the Supabase
 * clients (see `lib/fetch-timeout.ts`). A slow page can then be read as "render
 * waited 340 ms on a PostgREST select" instead of "the page was slow".
 *
 * On Vercel this exports to the deployment's own tracing backend; anywhere else
 * the SDK stays idle, so `npm run dev` and CI pay nothing for it.
 *
 * Two deliberate details:
 *
 *   • **Loaded lazily and only in Node.** Importing `@vercel/otel` at the top of
 *     this file pulled ~58 kB into the *edge* bundle, which Next then attaches to
 *     the middleware that runs on every single request. Guarding on the runtime
 *     and importing inside the branch keeps the hot path clean and leaves the
 *     204 kB edge-instrumentation chunk out of the deployment entirely.
 *   • **No custom sampler.** Everything is traced while traffic is small enough to
 *     afford it. When it is not, set `OTEL_TRACES_SAMPLER=parentbased_traceidratio`
 *     and `OTEL_TRACES_SAMPLER_ARG=0.1` in the project's environment — no code change.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "edge") return;

  const { registerOTel } = await import("@vercel/otel");
  registerOTel({ serviceName: "khaka-master" });
}
