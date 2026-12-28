import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { ArrowRight, Heart, LogOut, Package, Ruler } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { signOut } from "@/app/actions";
import { coverOf, mediaUrl } from "@/lib/media";
import { formatDate, inrRange } from "@/lib/format";
import type { Design } from "@/lib/types";

export const metadata = { title: "Profile" };

const STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  submitted: "Sent — awaiting quote",
  quoted: "Quote ready",
  accepted: "Accepted",
  rejected: "Declined",
  expired: "Expired",
  converted: "Converted to order",
};

export default async function ProfilePage() {
  const profile = await getProfile();
  if (!profile) redirect("/login?next=/profile");

  const supabase = await createClient();
  const [requests, favorites] = await Promise.all([
    supabase
      .from("custom_requests")
      .select("id,title,garment_type,status,quantity,budget_min_paise,budget_max_paise,created_at")
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("favorites")
      .select("created_at, designs(*, design_media(id,kind,storage_path,dominant_color,alt_text,width,height,is_cover,sort))")
      .order("created_at", { ascending: false })
      .limit(6),
  ]);

  const savedDesigns = (favorites.data ?? [])
    .map((row) => (row as unknown as { designs: Design | null }).designs)
    .filter((d): d is Design => Boolean(d));

  const initials = (profile.full_name || profile.email || "?")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="container-page py-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-ink font-display text-xl text-ivory">
            {initials}
          </span>
          <div>
            <p className="eyebrow">Profile</p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl">
              {profile.full_name || "Your account"}
            </h1>
            <p className="mt-0.5 text-[12px] text-muted">
              {profile.email}
              {profile.phone ? ` · ${profile.phone}` : " · add a phone number to speed up quotes"}
            </p>
          </div>
        </div>
        <form action={signOut}>
          <button className="btn-ghost text-xs">
            <LogOut className="h-3.5 w-3.5" aria-hidden />
            Sign out
          </button>
        </form>
      </header>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {[
          { href: "/orders", label: "Orders", hint: "Track digital and physical work", icon: Package },
          { href: "/request", label: "New request", hint: "Send a design brief", icon: Ruler },
          { href: "/designs", label: "Saved & gallery", hint: "Find your favourites", icon: Heart },
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group flex items-center justify-between gap-3 rounded-xl2 border border-line bg-pearl px-4 py-4 transition-all hover:-translate-y-0.5 hover:shadow-soft"
          >
            <span className="flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-sand/60">
                <item.icon className="h-4 w-4 text-ink/70" aria-hidden />
              </span>
              <span className="leading-tight">
                <span className="block text-[13px] font-medium">{item.label}</span>
                <span className="block text-[11px] text-muted">{item.hint}</span>
              </span>
            </span>
            <ArrowRight className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
        ))}
      </div>

      <section className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl">Your enquiries</h2>
          <Link href="/request" className="text-[11px] text-muted underline underline-offset-4 hover:text-ink">
            Start a new one
          </Link>
        </div>

        {requests.data && requests.data.length > 0 ? (
          <ul className="mt-3 divide-y divide-line overflow-hidden rounded-xl2 border border-line bg-pearl">
            {requests.data.map((request) => (
              <li key={request.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium">{request.title || "Custom request"}</p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {request.garment_type || "Custom"} · {formatDate(request.created_at)}
                    {request.budget_min_paise || request.budget_max_paise
                      ? ` · ${inrRange(request.budget_min_paise, request.budget_max_paise)}`
                      : ""}
                  </p>
                </div>
                <span className="rounded-full bg-gold-wash px-2.5 py-1 text-[10px] font-medium text-gold-dark">
                  {STATUS_LABEL[request.status] ?? request.status}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 rounded-xl2 border border-dashed border-line bg-pearl/60 px-4 py-8 text-center text-[13px] text-graphite">
            Nothing sent yet. The first brief usually starts with a photo of the fabric.
          </p>
        )}
      </section>

      <section className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl">Saved designs</h2>
          <Link href="/designs" className="text-[11px] text-muted underline underline-offset-4 hover:text-ink">
            Browse
          </Link>
        </div>

        {savedDesigns.length > 0 ? (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {savedDesigns.map((design) => {
              const cover = coverOf(design);
              return (
                <Link
                  key={design.id}
                  href={`/designs/${design.code}`}
                  className="group overflow-hidden rounded-xl border border-line bg-pearl"
                >
                  <div className="relative aspect-[4/5] bg-sand/50">
                    {cover ? (
                      <Image
                        src={mediaUrl(cover.storage_path)}
                        alt={cover.alt_text || design.title}
                        fill
                        sizes="(max-width: 640px) 45vw, 200px"
                        className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    ) : null}
                  </div>
                  <p className="truncate px-2.5 py-2 text-[11px] font-medium">{design.title}</p>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="mt-3 rounded-xl2 border border-dashed border-line bg-pearl/60 px-4 py-8 text-center">
            <Heart className="mx-auto h-5 w-5 text-gold-dark" aria-hidden />
            <p className="mt-2 text-[13px] text-graphite">
              Tap the heart on any design and it will wait here.
            </p>
            <Link href="/designs" className="btn-ghost mt-4 text-xs">
              Find something to save
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
