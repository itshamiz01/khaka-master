import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getCategories } from "@/lib/queries";
import { DesignForm } from "../design-form";

export const metadata = { title: "Add design" };

export default async function NewDesignPage() {
  const { supabase } = await requireAdmin();
  const categories = await getCategories(supabase);

  return (
    <div>
      <Link href="/admin/designs" className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Back to designs
      </Link>
      <h2 className="mt-3 text-2xl">Add a design</h2>
      <p className="mt-1 max-w-[60ch] text-sm text-muted">
        Design numbers are generated automatically (e.g. <code className="text-ink">KM-LEH-1042</code>) and never
        reused — customers quote them for years.
      </p>
      <div className="mt-6">
        <DesignForm categories={categories} />
      </div>
    </div>
  );
}
