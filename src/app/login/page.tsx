import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; mode?: string }>;
}) {
  const sp = await searchParams;

  return (
    <div className="container-page grid min-h-[70vh] items-center gap-12 py-14 lg:grid-cols-2">
      <div className="hidden lg:block">
        <p className="eyebrow">Your account</p>
        <h1 className="mt-3 text-4xl leading-tight">
          Quotes, measurements and order history in one place.
        </h1>
        <p className="mt-4 max-w-[42ch] text-[15px] leading-relaxed text-graphite">
          Sign in to request a quote, save designs and follow your order from khaka to delivery.
        </p>
        <ul className="mt-8 space-y-3 text-sm text-graphite">
          {[
            "Written quotes with advance and delivery dates",
            "Proof photos at every production stage",
            "Invoices and payment history you can download",
          ].map((line) => (
            <li key={line} className="flex items-start gap-2.5">
              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-gold" aria-hidden />
              {line}
            </li>
          ))}
        </ul>
      </div>

      <div className="mx-auto w-full max-w-md">
        <div className="card p-6 sm:p-8">
          <h2 className="text-2xl">Welcome back</h2>
          <p className="mt-1 text-sm text-muted">
            New here?{" "}
            <Link href="/designs" className="text-gold-dark underline underline-offset-4">
              Browse the catalogue first
            </Link>{" "}
            — no account needed.
          </p>

          <Suspense fallback={<div className="skeleton mt-6 h-64 rounded-xl" />}>
            <LoginForm next={sp.next} defaultMode={sp.mode === "signup" ? "signup" : "signin"} />
          </Suspense>
        </div>

        <p className="mt-4 text-center text-xs text-muted">
          We sign you in by email. Your phone number is what we use for orders and delivery.
        </p>
      </div>
    </div>
  );
}
