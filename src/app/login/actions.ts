"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { enforceRateLimit, rateLimitMessage, clientIpKey } from "@/lib/rate-limit";
import { email as validEmail, password as validPassword, phone as validPhone, text, errorMessage } from "@/lib/validate";

export type AuthState = { ok: boolean; error?: string; notice?: string };

/**
 * Authentication runs on the server so the session cookie can be HttpOnly.
 * The browser never sees a token, so an XSS bug cannot exfiltrate a session.
 */

const SAFE_NEXT = (raw: string | null): string => {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/account";
  return raw;
};

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const next = SAFE_NEXT(String(formData.get("next") ?? "") || null);

  let emailValue: string;
  try {
    emailValue = validEmail(formData.get("email"));
  } catch (error) {
    return { ok: false, error: errorMessage(error, "Enter a valid email address.") };
  }

  // Password is not length-checked on sign-in (existing accounts may be shorter);
  // it only needs to be present.
  const password = String(formData.get("password") ?? "");
  if (!password) return { ok: false, error: "Enter your password." };

  const ip = clientIpKey(await headers());
  const perIp = await enforceRateLimit(`auth:signin:ip:${ip}`, 10, 15 * 60);
  if (!perIp.allowed) return { ok: false, error: rateLimitMessage(perIp.retryAfter) };

  const perAccount = await enforceRateLimit(`auth:signin:email:${emailValue}`, 10, 15 * 60);
  if (!perAccount.allowed) return { ok: false, error: rateLimitMessage(perAccount.retryAfter) };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: emailValue, password });

  if (error) {
    // A network/auth-service failure is not a wrong password — say so.
    if (error.name === "AuthRetryableFetchError" || /fetch|network/i.test(error.message)) {
      return { ok: false, error: "Sign-in is temporarily unavailable. Please try again in a moment." };
    }
    // Never reveal whether the account exists.
    return { ok: false, error: "Email or password is incorrect." };
  }

  redirect(next);
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  let emailValue: string;
  let passwordValue: string;
  let fullName: string;
  let phoneValue: string;

  try {
    emailValue = validEmail(formData.get("email"));
    passwordValue = validPassword(formData.get("password"));
    fullName = text(formData.get("full_name"), "Full name", { max: 80, min: 2, required: true });
    phoneValue = validPhone(formData.get("phone"), { required: true });
  } catch (error) {
    return { ok: false, error: errorMessage(error, "Please check the form and try again.") };
  }

  const ip = clientIpKey(await headers());
  const verdict = await enforceRateLimit(`auth:signup:ip:${ip}`, 5, 60 * 60);
  if (!verdict.allowed) return { ok: false, error: rateLimitMessage(verdict.retryAfter) };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: emailValue,
    password: passwordValue,
    options: { data: { full_name: fullName, phone: phoneValue } },
  });

  if (error) return { ok: false, error: error.message };

  // Email confirmation is on: no session yet, so send them to sign in.
  if (!data.session) {
    return {
      ok: true,
      notice: "Check your inbox to confirm your email, then sign in.",
    };
  }

  redirect("/account");
}
