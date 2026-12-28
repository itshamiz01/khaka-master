import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { ArrowRight, LogOut, Package, Heart } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { signOut } from "@/app/actions";
import { coverOf, mediaUrl } from "@/lib/media";
import { formatDate, inrRange } from "@/lib/format";
import type { Design } from "@/lib/types";

export const metadata = { title: "My account" };

const STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  submitted: "Sent — awaiting quote",
  quoted: "Quote ready",
  accepted: "Accepted",
  rejected: "Declined",
  expired: "Expired",
  converted: "Converted to order",
};

export default async function AccountPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login?next=/account");

  const supabase = await createClient();
  const [requests, favorites] = await Promise.all([
    supabase
      .from("custom_requests")
      .select("id,title,garment_type,status,quantity,budget_min_paise,budget_max_paise,created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("favorites")
      .select("created_at, designs(*, design_media(id,kind,storage_path,dominant_color,alt_text,width,height,is_cover,sort))")
      .order("created_at", { ascending: false }),
  ]);

  const savedDesigns = (favorites.data ?? [])
    .map((row) => (row as unknown as { designs: Design | null }).designs)
    .filter((d): d is Design => Boolean(d));

  return (
    <div className="container-page py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Account</p>
          <h1 className="mt-2 text-3xl sm:text-4xl">
            {profile.full_name || "Your account"}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {profile.email}
            {profile.phone ? ` · ${profile.phone}` : ""}
          </p>
        </div>
        <form action={signOut}>
          <button type="submit" className="btn-ghost text-xs">
            <LogOut className="h-3.5 w-3.5" aria-hidden /> Sign out
          </button>
        </form>
      </header>

      <section className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-2xl">
            <Package className="h-5 w-5 text-gold-dark" aria-hidden /> Requests & orders
          </h2>
          <Link href="/request" className="text-xs text-muted underline underline-offset-4 hover:text-ink">
            New request
          </Link>
        </div>

        {requests.data && requests.data.length > 0 ? (
          <ul className="mt-4 divide-y divide-line overflow-hidden rounded-xl2 border border-line bg-pearl">
            {requests.data.map((request) => (
              <li key={request.id} className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">
                    {request.title || `${request.garment_type ?? "Custom"} request`}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    Sent {formatDate(request.created_at)} · Qty {request.quantity}
                    {request.budget_max_paise
                      ? ` · Budget ${inrRange(request.budget_min_paise, request.budget_max_paise)}`
                      : ""}
                  </p>
                </div>
                <span className="chip text-[11px]">
                  {STATUS_LABEL[request.status] ?? request.status}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-4 rounded-xl2 border border-dashed border-line bg-pearl/60 p-8 text-center">
            <p className="font-display text-xl">No requests yet</p>
            <p className="mx-auto mt-1 max-w-[38ch] text-sm text-muted">
              Pick a design you like, or send us your own reference — either way it starts here.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link href="/designs" className="btn-primary">Browse designs</Link>
              <Link href="/request" className="btn-ghost">Send a custom idea</Link>
            </div>
          </div>
        )}
      </section>

      <section className="mt-12">
        <h2 className="flex items-center gap-2 text-2xl">
          <Heart className="h-5 w-5 text-gold-dark" aria-hidden /> Saved designs
        </h2>

        {savedDesigns.length > 0 ? (
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {savedDesigns.map((design) => {
              const cover = coverOf(design);
              return (
                <Link key={design.id} href={`/designs/${design.code}`} className="group">
                  <div className="relative aspect-[4/5] overflow-hidden rounded-xl2 bg-sand">
                    {cover && (
                      <Image
                        src={mediaUrl(cover.storage_path)}
                        alt={design.title}
                        fill
                        sizes="(max-width: 640px) 45vw, 200px"
                        className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    )}
                  </div>
                  <p className="mt-2 text-sm font-medium">{design.title}</p>
                  <p className="text-xs text-muted">{inrRange(design.price_min_paise, design.price_max_paise)}</p>
                </Link>
              );
            })}
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted">
            Nothing saved yet.{" "}
            <Link href="/designs" className="underline underline-offset-4 hover:text-ink">
              Find something you like
            </Link>{" "}
            <ArrowRight className="inline h-3 w-3" aria-hidden />
          </p>
        )}
      </section>
    </div>
  );
}
