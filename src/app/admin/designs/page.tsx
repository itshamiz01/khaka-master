import Link from "next/link";
import { Eye, EyeOff, Plus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { togglePublishForm } from "@/app/actions";
import { setReadiness } from "@/lib/khaka";
import { inrRange, leadTime } from "@/lib/format";
import { coverOf, mediaUrl } from "@/lib/media";
import type { Design } from "@/lib/types";

export const metadata = { title: "Manage designs" };

export default async function AdminDesigns() {
  const { supabase } = await requireAdmin();

  const { data } = await supabase
    .from("designs")
    .select("id,code,title,price_min_paise,price_max_paise,lead_time_days,is_published,patterns_verified,garment_type,placement,design_media(id,kind,storage_path,dominant_color,alt_text,width,height,is_cover,sort)")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  const designs = (data ?? []) as unknown as Design[];

  // The atelier's worklist: a design cannot honestly be sold as a complete set until
  // its patterns have been confirmed. Count them here so nobody has to hunt.
  const unverified = designs.filter((d) => !setReadiness(d).ready).length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl">Designs</h2>
          <p className="mt-0.5 text-sm text-muted">
            {designs.filter((d) => d.is_published).length} published · {designs.length} total
            {unverified > 0 && (
              <>
                {" · "}
                <span className="text-gold-dark">{unverified} need khaka verification</span>
              </>
            )}
          </p>
        </div>
        <Link href="/admin/designs/new" className="btn-primary">
          <Plus className="h-4 w-4" aria-hidden /> Add design
        </Link>
      </div>

      <div className="mt-5 overflow-hidden rounded-xl2 border border-line bg-pearl">
        <div className="hidden grid-cols-[64px_1fr_140px_120px_150px] gap-4 border-b border-line bg-sand/40 px-4 py-3 text-[10px] uppercase tracking-wider text-muted sm:grid">
          <span>Photo</span>
          <span>Design</span>
          <span>Price band</span>
          <span>Lead time</span>
          <span className="text-right">Status</span>
        </div>

        <ul className="divide-y divide-line">
          {designs.map((design) => {
            const cover = coverOf(design);
            return (
              <li
                key={design.id}
                className="grid grid-cols-1 gap-3 px-4 py-4 sm:grid-cols-[64px_1fr_140px_120px_150px] sm:items-center sm:gap-4"
              >
                <div className="relative hidden h-16 w-14 overflow-hidden rounded-lg bg-sand sm:block">
                  {cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={mediaUrl(cover.storage_path)} alt="" className="h-full w-full bg-pearl object-contain" />
                  ) : (
                    <span className="grid h-full w-full place-items-center text-[10px] text-muted">none</span>
                  )}
                </div>

                <div className="min-w-0">
                  <Link href={`/admin/designs/${design.id}`} className="truncate text-sm font-medium hover:underline">
                    {design.title}
                  </Link>
                  <p className="text-xs text-muted">
                    {design.code} · {design.garment_type ?? "—"} · {design.placement ?? "—"}
                  </p>
                </div>

                <div className="text-sm">{inrRange(design.price_min_paise, design.price_max_paise)}</div>
                <div className="text-sm text-graphite">{leadTime(design.lead_time_days)}</div>

                <div className="flex items-center justify-between gap-2 sm:justify-end">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] ${
                      design.is_published ? "bg-emerald-light text-emerald" : "bg-sand text-muted"
                    }`}
                  >
                    {design.is_published ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                    {design.is_published ? "Live" : "Draft"}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] ${
                      setReadiness(design).ready ? "bg-emerald-light text-emerald" : "bg-gold-wash text-gold-dark"
                    }`}
                    title="Patterns are shown to customers only after the set is verified"
                  >
                    {setReadiness(design).label}
                  </span>
                  <form action={togglePublishForm}>
                    <input type="hidden" name="id" value={design.id} />
                    <input type="hidden" name="publish" value={String(!design.is_published)} />
                    <button className="rounded-full border border-line px-2.5 py-1 text-[11px] text-graphite hover:border-gold hover:text-ink">
                      {design.is_published ? "Unpublish" : "Publish"}
                    </button>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>

        {designs.length === 0 && (
          <div className="px-6 py-16 text-center">
            <p className="font-display text-xl">No designs yet</p>
            <p className="mt-1 text-sm text-muted">Add your first design — it appears on the site instantly.</p>
            <Link href="/admin/designs/new" className="btn-primary mt-5">Add design</Link>
          </div>
        )}
      </div>
    </div>
  );
}
