"use client";

import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { signIn, signUp, type AuthState } from "./actions";

type Mode = "signin" | "signup";

const INITIAL: AuthState = { ok: false };

export function LoginForm({ next, defaultMode }: { next?: string; defaultMode: Mode }) {
  const [mode, setMode] = useState<Mode>(defaultMode);
  const [signInState, signInAction, signingIn] = useActionState(signIn, INITIAL);
  const [signUpState, signUpAction, signingUp] = useActionState(signUp, INITIAL);

  const state = mode === "signin" ? signInState : signUpState;
  const busy = mode === "signin" ? signingIn : signingUp;
  const action = mode === "signin" ? signInAction : signUpAction;

  return (
    <form action={action} className="mt-6 space-y-4">
      <input type="hidden" name="next" value={next ?? ""} />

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
          minLength={mode === "signup" ? 10 : 6}
          className="field"
          placeholder={mode === "signup" ? "At least 10 characters" : "Your password"}
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
        />
        {mode === "signup" && (
          <p className="mt-1 text-[11px] text-muted">
            Ten characters or more, mixing letters with numbers or a symbol.
          </p>
        )}
      </div>

      {state.error && (
        <p role="alert" className="rounded-xl border border-wine/20 bg-wine/5 px-3.5 py-2.5 text-xs text-wine">
          {state.error}
        </p>
      )}
      {state.notice && (
        <p role="status" className="rounded-xl border border-emerald/20 bg-emerald-light px-3.5 py-2.5 text-xs text-emerald">
          {state.notice}
        </p>
      )}

      <button type="submit" disabled={busy} className="btn-primary w-full">
        {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {mode === "signup" ? "Create account" : "Sign in"}
      </button>

      <button
        type="button"
        onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
        className="w-full text-center text-xs text-muted underline underline-offset-4 hover:text-ink"
      >
        {mode === "signin" ? "New customer? Create an account" : "Already have an account? Sign in"}
      </button>
    </form>
  );
}
