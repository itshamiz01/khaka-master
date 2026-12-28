import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { PublicProfile } from "@/lib/types";

export async function getSession() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function getProfile(): Promise<PublicProfile | null> {
  const { supabase, user } = await getSession();
  if (!user) return null;
  const { data } = await supabase
    .from("profiles")
    .select("id,full_name,email,phone,role,locale")
    .eq("id", user.id)
    .maybeSingle();
  return (data as PublicProfile) ?? null;
}

/** Gate for /admin. Middleware handles "not logged in"; this handles "not allowed". */
export async function requireAdmin(next = "/admin") {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);

  const { data: profile } = await supabase
    .from("profiles")
    .select("id,full_name,email,phone,role,locale")
    .eq("id", user.id)
    .maybeSingle();

  const role = profile?.role ?? "customer";
  if (!["admin", "staff", "artisan"].includes(role)) {
    redirect("/?denied=1");
  }

  return { supabase, user, profile: profile as PublicProfile };
}
