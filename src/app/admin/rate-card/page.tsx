import { requireAdmin } from "@/lib/auth";
import { saveRateCardForm } from "@/app/actions";
import { inr } from "@/lib/format";
import { RateCardForm } from "./rate-card-form";

export const metadata = { title: "Rate card — admin" };

const KIND_LABEL: Record<string, string> = {
  garment: "Garment / khaka type",
  paper: "Paper grade",
  pinning: "Pinning",
  artwork: "Custom artwork",
};

export default async function AdminRateCard({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin("/admin/rate-card");

  const [{ data: rows }, { data: setting }] = await Promise.all([
    supabase
      .from("rate_card")
      .select("id,kind,code,label_en,label_hi,description_en,price_paise,min_paise,max_paise,sort,is_active,needs_review")
      .order("kind", { ascending: true })
      .order("sort", { ascending: true }),
    supabase.from("site_settings").select("value").eq("key", "rates_reviewed").maybeSingle(),
  ]);

  const rates = rows ?? [];
  const reviewed = Boolean((setting?.value as { reviewed?: boolean } | null)?.reviewed);
  const pending = rates.filter((r) => r.needs_review).length;
  const kinds = ["garment", "paper", "pinning", "artwork"];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl">Rate card</h2>
          <p className="mt-0.5 text-sm text-muted">
            {rates.length} lines · {pending > 0 ? `${pending} still on reference prices` : "all reviewed"}
          </p>
        </div>
        <p className="max-w-[46ch] text-[11px] leading-relaxed text-muted">
          These prices drive the public calculator. Nothing here is hardcoded in the site — saving a line
          marks it reviewed and drops the “reference rates” notice.
        </p>
      </div>

      {sp.error && (
        <p className="mt-4 rounded-xl2 border border-wine/40 bg-wine/5 px-4 py-3 text-[12px] text-wine">
          {sp.error}
        </p>
      )}
      {sp.saved && (
        <p className="mt-4 rounded-xl2 border border-emerald/30 bg-emerald-light px-4 py-3 text-[12px] text-emerald">
          Rate card saved.
        </p>
      )}

      {!reviewed && (
        <p className="mt-4 rounded-xl2 border border-gold/40 bg-gold-wash/50 px-4 py-3 text-[11px] leading-relaxed text-gold-dark">
          <strong>Reference prices.</strong> The calculator currently tells customers these are
          introductory rates. Review each line, save, and switch the flag below when you are ready.
        </p>
      )}

      <form action={saveRateCardForm} className="mt-6 space-y-8">
        {kinds.map((kind) => {
          const group = rates.filter((r) => r.kind === kind);
          if (group.length === 0) return null;
          return (
            <section key={kind}>
              <h3 className="text-xs uppercase tracking-[0.14em] text-gold-dark">{KIND_LABEL[kind] ?? kind}</h3>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-muted">
                      <th className="py-2 pr-3 font-medium">Line</th>
                      <th className="py-2 pr-3 font-medium">Price ₹</th>
                      <th className="py-2 pr-3 font-medium">Min ₹</th>
                      <th className="py-2 pr-3 font-medium">Max ₹</th>
                      <th className="py-2 pr-3 font-medium">Active</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.map((row) => (
                      <tr key={row.id} className="border-b border-line/60 align-top">
                        <td className="py-2.5 pr-3">
                          <p className="font-medium text-ink">{row.label_en}</p>
                          {row.label_hi && (
                            <p className="text-[11px] text-muted" lang="hi">
                              {row.label_hi}
                            </p>
                          )}
                          <p className="mt-0.5 font-mono text-[10px] text-muted">{row.code}</p>
                        </td>
                        <td className="py-2.5 pr-3">
                          <input
                            name={`price_${row.id}`}
                            defaultValue={Math.round(Number(row.price_paise) / 100)}
                            inputMode="numeric"
                            className="field w-24"
                            aria-label={`Price for ${row.label_en}`}
                          />
                        </td>
                        <td className="py-2.5 pr-3">
                          <input
                            name={`min_${row.id}`}
                            defaultValue={row.min_paise === null ? "" : Math.round(Number(row.min_paise) / 100)}
                            inputMode="numeric"
                            className="field w-24"
                            aria-label={`Minimum for ${row.label_en}`}
                          />
                        </td>
                        <td className="py-2.5 pr-3">
                          <input
                            name={`max_${row.id}`}
                            defaultValue={row.max_paise === null ? "" : Math.round(Number(row.max_paise) / 100)}
                            inputMode="numeric"
                            className="field w-24"
                            aria-label={`Maximum for ${row.label_en}`}
                          />
                        </td>
                        <td className="py-2.5 pr-3">
                          <input
                            type="checkbox"
                            name={`active_${row.id}`}
                            value="1"
                            defaultChecked={Boolean(row.is_active)}
                            aria-label={`${row.label_en} active`}
                            className="h-4 w-4 accent-[#1c1a17]"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl2 border border-line bg-pearl p-4">
          <label className="flex items-start gap-3 text-[12px] leading-relaxed text-graphite">
            <input
              type="checkbox"
              name="rates_reviewed"
              value="1"
              defaultChecked={reviewed}
              className="mt-0.5 h-4 w-4 accent-[#1c1a17]"
            />
            <span>
              <span className="font-medium text-ink">These prices are approved.</span> Turns off the
              “introductory reference rates” notice on the calculator and in WhatsApp messages.
            </span>
          </label>
          <RateCardForm />
        </div>
      </form>
    </div>
  );
}
