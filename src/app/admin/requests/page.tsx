import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { Inbox } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { formatDate, inr, inrRange, titleCase } from "@/lib/format";

export const metadata = { title: "Requests" };

const STATUS_STYLE: Record<string, string> = {
  submitted: "bg-gold-wash text-gold-dark",
  quoted: "bg-emerald-light text-emerald",
  accepted: "bg-emerald-light text-emerald",
  converted: "bg-emerald-light text-emerald",
  rejected: "bg-sand text-muted",
  expired: "bg-sand text-muted",
  draft: "bg-sand text-muted",
};

export default async function AdminRequests() {
  const { supabase } = await requireAdmin();

  const { data, error } = await supabase
    .from("custom_requests")
    .select(
      "id,title,garment_type,fabric,colour,quantity,status,budget_min_paise,budget_max_paise,deadline,notes,created_at,paper_grade,pinning,custom_artwork,estimate_paise,per_piece_paise,service_slug," +
        "profiles!custom_requests_customer_id_fkey(full_name,phone,email)," +
        "request_media(id,kind,storage_path)",
    )
    .order("created_at", { ascending: false });

  const requests = (data ?? []) as unknown as {
    id: string;
    title: string | null;
    garment_type: string | null;
    fabric: string | null;
    colour: string | null;
    quantity: number;
    status: string;
    budget_min_paise: number | null;
    budget_max_paise: number | null;
    deadline: string | null;
    notes: string | null;
    paper_grade: string | null;
    pinning: string | null;
    custom_artwork: boolean | null;
    estimate_paise: number | null;
    per_piece_paise: number | null;
    service_slug: string | null;
    created_at: string;
    profiles: { full_name: string | null; phone: string | null; email: string | null } | null;
    request_media: { id: string; kind: string; storage_path: string }[];
  }[];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl">Requests</h2>
          <p className="mt-0.5 text-sm text-muted">
            {requests.filter((r) => r.status === "submitted").length} awaiting a quote
          </p>
        </div>
      </div>

      {error && (
        <p className="mt-4 rounded-xl border border-wine/20 bg-wine/5 px-4 py-3 text-xs text-wine">
          Could not load requests: {error.message}
        </p>
      )}

      {requests.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={Inbox}
            title="No requests yet"
            body="When a customer sends a custom order it lands here with their references attached. Until then, a good next step is to share a design on WhatsApp so people know what to ask for."
            action={{ href: "/admin/designs", label: "Pick a design to share" }}
            secondary={{ href: "/designs", label: "See the public catalogue" }}
          />
        </div>
      ) : (
        <ul className="mt-5 space-y-3">
          {requests.map((request) => (
            <li key={request.id} className="rounded-xl2 border border-line bg-pearl p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium">
                    {request.title || `${titleCase(request.garment_type)} request`}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {request.profiles?.full_name || "Customer"}
                    {request.profiles?.phone ? ` · ${request.profiles.phone}` : ""}
                    {" · "}
                    {formatDate(request.created_at)}
                  </p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-[11px] ${STATUS_STYLE[request.status] ?? "bg-sand text-muted"}`}>
                  {request.status}
                </span>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs sm:grid-cols-4">
                <div>
                  <dt className="text-muted">Garment</dt>
                  <dd>{titleCase(request.garment_type)}</dd>
                </div>
                <div>
                  <dt className="text-muted">Quantity</dt>
                  <dd>{request.quantity}</dd>
                </div>
                <div>
                  <dt className="text-muted">Budget</dt>
                  <dd>{inrRange(request.budget_min_paise, request.budget_max_paise)}</dd>
                  {request.estimate_paise ? (
                    <dd className="text-gold-dark">
                      {inr(request.estimate_paise)} estimate
                      {request.per_piece_paise ? ` · ${inr(request.per_piece_paise)}/piece` : ""}
                    </dd>
                  ) : null}
                  {(request.paper_grade || request.pinning) && (
                    <dd className="text-[11px] text-muted">
                      {[request.paper_grade && `paper: ${request.paper_grade}`, request.pinning && `pinning: ${request.pinning}`, request.custom_artwork && "custom artwork"]
                        .filter(Boolean)
                        .join(" · ")}
                    </dd>
                  )}
                </div>
                <div>
                  <dt className="text-muted">Needed by</dt>
                  <dd>{request.deadline ? formatDate(request.deadline) : "Not set"}</dd>
                </div>
              </dl>

              {request.notes && (
                <p className="mt-3 rounded-lg bg-sand/50 px-3 py-2 text-xs leading-relaxed text-graphite">
                  {request.notes}
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="text-muted">
                  {request.request_media.length} reference file{request.request_media.length === 1 ? "" : "s"}
                </span>
                {request.profiles?.phone && (
                  <a
                    href={`https://wa.me/91${request.profiles.phone.replace(/\D/g, "").slice(-10)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-emerald underline underline-offset-4"
                  >
                    WhatsApp customer
                  </a>
                )}
                <Link
                  href={`/admin/requests/${request.id}/quote`}
                  className="rounded-full bg-gold-wash px-3 py-1 text-[10px] font-medium uppercase tracking-wider text-gold-dark transition hover:bg-gold hover:text-ink"
                >
                  {request.status === "submitted" ? "Build quotation" : "Review quotation"}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-6 text-xs text-muted">
        A quotation you send appears on the customer&apos;s orders screen with an accept or decline button. When
        they accept, the quotation turns into an order — see{" "}
        <Link href="/admin/quotes" className="underline underline-offset-4">
          quotations
        </Link>
        .
      </p>
    </div>
  );
}
