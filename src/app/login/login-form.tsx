"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Mode = "signin" | "signup";

export function LoginForm({ next, defaultMode }: { next?: string; defaultMode: Mode }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(defaultMode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const redirectTo = next && next.startsWith("/") ? next : "/account";

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);

    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const fullName = String(form.get("full_name") ?? "").trim();
    const phone = String(form.get("phone") ?? "").trim();

    const supabase = createClient();

    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName, phone } },
      });
      if (error) {
        setError(error.message);
        setBusy(false);
        return;
      }
      if (!data.session) {
        setNotice("Check your inbox to confirm your email, then sign in.");
        setMode("signin");
        setBusy(false);
        return;
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setError(error.message);
        setBusy(false);
        return;
      }
    }

    // Keep the phone number on the profile — it is the identity the atelier uses.
    if (phone || fullName) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        await supabase
          .from("profiles")
          .update({ ...(fullName ? { full_name: fullName } : {}), ...(phone ? { phone } : {}) })
          .eq("id", user.id);
      }
    }

    router.push(redirectTo);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4">
      {mode === "signup" && (
        <>
          <div>
            <label className="label" htmlFor="full_name">Full name</label>
            <input id="full_name" name="full_name" required className="field" placeholder="Ayesha Khan" autoComplete="name" />
          </div>
          <div>
            <label className="label" htmlFor="phone">Mobile number</label>
            <input
              id="phone"
              name="phone"
              required
              inputMode="tel"
              className="field"
              placeholder="98765 43210"
              autoComplete="tel"
            />
            <p className="mt-1 text-[11px] text-muted">Used for order updates and courier calls.</p>
          </div>
        </>
      )}

      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" required className="field" placeholder="you@example.com" autoComplete="email" />
      </div>

      <div>
        <label className="label" htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          className="field"
          placeholder="At least 8 characters"
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
        />
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-wine/20 bg-wine/5 px-3.5 py-2.5 text-xs text-wine">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl border border-emerald/20 bg-emerald-light px-3.5 py-2.5 text-xs text-emerald">
          {notice}
        </p>
      )}

      <button type="submit" disabled={busy} className="btn-primary w-full">
        {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {mode === "signup" ? "Create account" : "Sign in"}
      </button>

      <button
        type="button"
        onClick={() => {
          setMode(mode === "signin" ? "signup" : "signin");
          setError(null);
          setNotice(null);
        }}
        className="w-full text-center text-xs text-muted underline underline-offset-4 hover:text-ink"
      >
        {mode === "signin" ? "New customer? Create an account" : "Already have an account? Sign in"}
      </button>
    </form>
  );
}
