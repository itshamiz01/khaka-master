import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getCategories } from "@/lib/queries";
import { DesignForm } from "../design-form";
import type { Design } from "@/lib/types";

export const metadata = { title: "Edit design" };

export default async function EditDesignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  const categories = await getCategories(supabase);

  const { data } = await supabase
    .from("designs")
    .select("*, design_media(id,kind,storage_path,dominant_color,alt_text,width,height,is_cover,sort,label,reference,note)")
    .eq("id", id)
    .maybeSingle();

  if (!data) notFound();
  const design = data as Design;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/admin/designs" className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-ink">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Back to designs
        </Link>
        {design.is_published && (
          <Link href={`/designs/${design.code}`} className="inline-flex items-center gap-1.5 text-xs text-graphite hover:text-ink">
            View on site <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </Link>
        )}
      </div>

      <h2 className="mt-3 text-2xl">Edit “{design.title}”</h2>
      <p className="mt-1 text-sm text-muted">Design number {design.code} is permanent.</p>

      <div className="mt-6">
        <DesignForm categories={categories} initial={design} />
      </div>
    </div>
  );
}
