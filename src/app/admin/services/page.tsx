import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { saveServiceForm, verifyServiceClaimForm } from "@/app/actions";
import { inr } from "@/lib/format";

export const metadata = { title: "Services — admin" };

type FeatureRow = {
  id: string;
  service_id: string;
  label_en: string;
  label_hi: string | null;
  is_claim: boolean;
  verified_at: string | null;
};

type ServiceRow = {
  id: string;
  slug: string;
  name_en: string;
  name_hi: string | null;
  category_en: string;
  tagline_en: string | null;
  description_en: string | null;
  description_hi: string | null;
  starting_price_paise: number | null;
  is_published: boolean;
  sort: number;
};

export default async function AdminServices({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin("/admin/services");

  const [{ data: services }, { data: features }] = await Promise.all([
    supabase
      .from("services")
      .select("id,slug,name_en,name_hi,category_en,tagline_en,description_en,description_hi,starting_price_paise,is_published,sort")
      .order("sort", { ascending: true }),
    supabase
      .from("service_features")
      .select("id,service_id,label_en,label_hi,is_claim,verified_at")
      .order("sort", { ascending: true }),
  ]);

  const rows = (services ?? []) as ServiceRow[];
  const allFeatures = (features ?? []) as FeatureRow[];
  const claims = allFeatures.filter((f) => f.is_claim);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl">Services</h2>
          <p className="mt-0.5 text-sm text-muted">
            {rows.length} services · {claims.filter((c) => !c.verified_at).length} specifications awaiting
            verification
          </p>
        </div>
        <Link href="/services" className="btn-ghost text-xs">
          View the public page
        </Link>
      </div>

      {sp.error && (
        <p className="mt-4 rounded-xl2 border border-wine/40 bg-wine/5 px-4 py-3 text-[12px] text-wine">
          {sp.error}
        </p>
      )}
      {sp.saved && (
        <p className="mt-4 rounded-xl2 border border-emerald/30 bg-emerald-light px-4 py-3 text-[12px] text-emerald">
          Saved.
        </p>
      )}

      <p className="mt-3 max-w-[70ch] text-[11px] leading-relaxed text-muted">
        Copy here is what customers read. A line marked <em>specification</em> stays hidden until you
        confirm it — the site never repeats a technical claim the studio has not checked.
      </p>

      <div className="mt-6 space-y-4">
        {rows.map((service) => {
          const serviceClaims = claims.filter((c) => c.service_id === service.id);
          const pending = serviceClaims.filter((c) => !c.verified_at).length;

          return (
            <details key={service.id} className="rounded-xl2 border border-line bg-pearl">
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3">
                <span>
                  <span className="text-sm font-medium text-ink">{service.name_en}</span>
                  <span className="ml-2 font-mono text-[10px] text-muted">{service.slug}</span>
                </span>
                <span className="flex items-center gap-2 text-[11px]">
                  <span
                    className={`rounded-full px-2 py-0.5 ${
                      service.is_published ? "bg-emerald-light text-emerald" : "bg-sand text-muted"
                    }`}
                  >
                    {service.is_published ? "Live" : "Hidden"}
                  </span>
                  {service.starting_price_paise ? (
                    <span className="text-graphite">from {inr(service.starting_price_paise)}</span>
                  ) : null}
                  {pending > 0 && (
                    <span className="rounded-full bg-gold-wash px-2 py-0.5 text-gold-dark">
                      {pending} to verify
                    </span>
                  )}
                </span>
              </summary>

              <form action={saveServiceForm} className="space-y-3 border-t border-line/70 px-4 py-4">
                <input type="hidden" name="id" value={service.id} />
                <input type="hidden" name="slug" value={service.slug} />

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor={`name_en_${service.id}`}>
                      Name (English)
                    </label>
                    <input
                      id={`name_en_${service.id}`}
                      name="name_en"
                      defaultValue={service.name_en}
                      className="field"
                      required
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor={`name_hi_${service.id}`}>
                      Name (Hindi)
                    </label>
                    <input
                      id={`name_hi_${service.id}`}
                      name="name_hi"
                      defaultValue={service.name_hi ?? ""}
                      className="field"
                      lang="hi"
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor={`category_en_${service.id}`}>
                      Category
                    </label>
                    <input
                      id={`category_en_${service.id}`}
                      name="category_en"
                      defaultValue={service.category_en}
                      className="field"
                      required
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor={`starting_price_${service.id}`}>
                      Starting price (₹) — leave blank for “quoted per piece”
                    </label>
                    <input
                      id={`starting_price_${service.id}`}
                      name="starting_price_rupees"
                      inputMode="numeric"
                      defaultValue={
                        service.starting_price_paise ? Math.round(service.starting_price_paise / 100) : ""
                      }
                      className="field"
                    />
                  </div>
                </div>

                <div>
                  <label className="label" htmlFor={`tagline_${service.id}`}>
                    Tagline
                  </label>
                  <input
                    id={`tagline_${service.id}`}
                    name="tagline_en"
                    defaultValue={service.tagline_en ?? ""}
                    className="field"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor={`description_en_${service.id}`}>
                      Description (English)
                    </label>
                    <textarea
                      id={`description_en_${service.id}`}
                      name="description_en"
                      defaultValue={service.description_en ?? ""}
                      rows={4}
                      className="field"
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor={`description_hi_${service.id}`}>
                      Description (Hindi)
                    </label>
                    <textarea
                      id={`description_hi_${service.id}`}
                      name="description_hi"
                      defaultValue={service.description_hi ?? ""}
                      rows={4}
                      className="field"
                      lang="hi"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-[12px] text-graphite">
                    <input
                      type="checkbox"
                      name="is_published"
                      value="1"
                      defaultChecked={service.is_published}
                      className="h-4 w-4 accent-[#1c1a17]"
                    />
                    Show on the public services page
                  </label>
                  <button type="submit" className="btn-primary text-xs">
                    Save service
                  </button>
                </div>
              </form>

              {serviceClaims.length > 0 && (
                <div className="border-t border-line/70 px-4 py-3">
                  <p className="text-[11px] uppercase tracking-[0.12em] text-gold-dark">Specifications</p>
                  <ul className="mt-2 space-y-2">
                    {serviceClaims.map((claim) => (
                      <li key={claim.id} className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[12px] text-graphite">
                          {claim.label_en}
                          <span className="ml-2 text-[10px] text-muted">
                            {claim.verified_at ? "verified · shown" : "unverified · hidden"}
                          </span>
                        </span>
                        <form action={verifyServiceClaimForm}>
                          <input type="hidden" name="id" value={claim.id} />
                          <input type="hidden" name="verified" value={claim.verified_at ? "0" : "1"} />
                          <button className="rounded-full border border-line px-2.5 py-1 text-[11px] text-graphite transition-colors hover:border-gold hover:text-ink">
                            {claim.verified_at ? "Withdraw" : "Verify"}
                          </button>
                        </form>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </details>
          );
        })}
      </div>
    </div>
  );
}
