#!/usr/bin/env node
/**
 * Post-deploy smoke test (item 31).
 *
 * Not a unit test and not a load test: it walks the routes a visitor actually
 * uses against a *running* deployment and checks that each one answers with the
 * status and the words we expect. Run it against a preview before promoting, and
 * against production after promoting.
 *
 *   npm run smoke                                  # http://localhost:3000
 *   npm run smoke -- https://khaka-master.vercel.app
 *
 * Exit code 0 = every check passed. 1 = something is broken; the failing check is
 * printed with what it got instead of what it wanted.
 */

const base = (process.argv[2] ?? process.env.SMOKE_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");

/**
 * @type {{name: string, path: string, expect: number[], contains?: string[],
 *         header?: string, headerIncludes?: string}[]}
 */
const CHECKS = [
  { name: "health", path: "/api/health", expect: [200], contains: ['"status":"ok"', '"database"'] },
  { name: "home", path: "/", expect: [200], contains: ["Khaka"] },
  { name: "catalogue", path: "/designs", expect: [200], contains: ["KM-"] },
  { name: "catalogue (no matches)", path: "/designs?q=zzzznotfound", expect: [200], contains: ["Nothing matches"] },
  { name: "request form", path: "/request", expect: [200], contains: ["Tell us what you want to make"] },
  { name: "login", path: "/login", expect: [200], contains: ["Sign in"] },
  { name: "404", path: "/this-page-does-not-exist", expect: [404], contains: ["not here"] },
  { name: "admin gate", path: "/admin", expect: [200, 307, 302] },
  {
    // The quotation builder is a money screen: signed out it must hand over to
    // /login, never render. 200 is allowed only because a streamed shell keeps
    // the status while the redirect payload rides inside the body.
    name: "quote builder gate",
    path: "/admin/requests/00000000-0000-0000-0000-000000000000/quote",
    expect: [307, 302],
  },
  {
    name: "health is uncached",
    path: "/api/health",
    expect: [200],
    header: "cache-control",
    headerIncludes: "no-store",
  },
];

const TIMEOUT_MS = 20000;

let failures = 0;

async function run() {
  console.log(`Smoke test → ${base}\n`);

  for (const check of CHECKS) {
    const started = Date.now();
    let status = 0;
    let body = "";
    let headers = new Headers();
    let problem = null;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      const response = await fetch(`${base}${check.path}`, { signal: controller.signal, redirect: "manual" });
      clearTimeout(timer);
      status = response.status;
      headers = response.headers;
      body = await response.text();
    } catch (error) {
      problem = `request failed: ${error.message}`;
    }

    if (!problem && !check.expect.includes(status)) {
      problem = `expected ${check.expect.join(" or ")}, got ${status}`;
    }
    if (!problem && check.contains) {
      const missing = check.contains.filter((needle) => !body.includes(needle));
      if (missing.length) problem = `missing text: ${missing.join(", ")}`;
    }
    if (!problem && check.header) {
      const actual = headers.get(check.header);
      if (!actual) problem = `missing header: ${check.header}`;
      else if (check.headerIncludes && !actual.includes(check.headerIncludes)) {
        problem = `${check.header} is "${actual}", expected to include "${check.headerIncludes}"`;
      }
    }
    if (!problem && check.name.includes("health") && !headers.get("x-request-id") && status === 200) {
      // The request id is how a log line gets matched to a page view.
      problem = "missing x-request-id header";
    }

    const ms = Date.now() - started;
    if (problem) {
      failures += 1;
      console.log(`  ✗ ${check.name.padEnd(24)} ${String(status).padStart(3)}  ${ms} ms  — ${problem}`);
    } else {
      console.log(`  ✓ ${check.name.padEnd(24)} ${String(status).padStart(3)}  ${ms} ms`);
    }
  }

  console.log("");
  if (failures) {
    console.log(`${failures} check${failures === 1 ? "" : "s"} failed on ${base}`);
    process.exit(1);
  }
  console.log(`All ${CHECKS.length} checks passed on ${base}`);
}

run().catch((error) => {
  console.error("Smoke test crashed:", error);
  process.exit(1);
});
