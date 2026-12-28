import Link from "next/link";
import type { Metadata } from "next";
import { Info } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getRateCard } from "@/lib/queries";
import { getProfile } from "@/lib/auth";
import { whatsappUrl } from "@/lib/contact";
import { RateCalculator } from "@/components/rate-calculator";
import { DataModeBanner } from "@/components/data-mode-banner";

export const metadata: Metadata = {
  title: "Khaka rate calculator",
  description:
    "Estimate the price of custom khaka work: garment type, paper grade, micro-pinning and artwork — priced live, confirmed by written quotation.",
};

export default async function CalculatorPage() {
  const supabase = await createClient();
  const [card, profile] = await Promise.all([getRateCard(supabase), getProfile()]);
  const whatsapp = whatsappUrl();

  return (
    <div>
      <DataModeBanner />

      <div className="container-page py-10">
        <header className="max-w-[62ch]">
          <p className="eyebrow">Custom work</p>
          <h1 className="mt-2 font-display text-4xl leading-[1.1] text-ink sm:text-[44px]">
            Transparent khaka pricing calculator
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-graphite">
            Choose your garment type, paper grade and pinning requirement to see an estimate instantly.
            Nothing is charged here — the studio confirms the final price in writing.
          </p>
        </header>

        <p className="mt-4 flex max-w-[62ch] items-start gap-2 rounded-xl border border-line bg-pearl px-4 py-3 text-[12px] leading-relaxed text-graphite">
          <Info className="mt-[2px] h-3.5 w-3.5 shrink-0 text-gold-dark" aria-hidden />
          <span>
            This calculator prices <strong className="font-medium">custom studio work</strong>. A
            ready-made design is a different purchase: one price for the finished design and its complete
            khaka set.{" "}
            <Link href="/designs" className="underline underline-offset-2 hover:text-ink">
              Browse ready-made designs
            </Link>
            .
          </span>
        </p>

        <div className="mt-8">
          <RateCalculator card={card} whatsapp={whatsapp} signedIn={Boolean(profile)} />
        </div>

        {!card.reviewed && (
          <p className="mt-8 max-w-[70ch] rounded-xl2 border border-gold/40 bg-gold-wash/50 px-4 py-3 text-[11px] leading-relaxed text-gold-dark">
            <strong>Pricing under review:</strong> these are introductory reference rates. Every estimate is
            checked by the studio before a quotation is issued, and the quotation is what you pay.
          </p>
        )}
      </div>
    </div>
  );
}
