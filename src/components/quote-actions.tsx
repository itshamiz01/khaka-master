"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { PackageCheck, Send } from "lucide-react";
import { createOrderFromQuote, sendQuote } from "@/app/actions";

/**
 * The two admin moves on a quotation: send it, or turn an accepted one into an
 * order. Both report what happened in words and refresh the row — no silent
 * state change, because the next person looking at this list needs to trust it.
 */
export function QuoteActions({
  quoteId,
  version,
  status,
  orderId,
}: {
  quoteId: string;
  version: number;
  status: string;
  orderId: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState<"sent" | "ordered" | null>(null);

  const onSend = () => {
    setMessage(null);
    startTransition(async () => {
      const result = await sendQuote(quoteId);
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      setDone("sent");
      router.refresh();
    });
  };

  const onOrder = () => {
    setMessage(null);
    startTransition(async () => {
      const result = await createOrderFromQuote(quoteId);
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      setDone("ordered");
      router.refresh();
    });
  };

  if (orderId || done === "ordered") {
    return (
      <Link href="/admin/orders" className="text-[11px] font-medium text-emerald underline underline-offset-2">
        Order raised →
      </Link>
    );
  }

  if (done === "sent") {
    return <span className="text-[11px] text-emerald">Sent — awaiting their answer</span>;
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-2">
        {status === "draft" && (
          <button type="button" className="btn-primary text-[11px]" onClick={onSend} disabled={pending}>
            <Send className="h-3 w-3" aria-hidden />
            {pending ? "Sending…" : "Send"}
          </button>
        )}
        {status === "accepted" && (
          <button type="button" className="btn-primary text-[11px]" onClick={onOrder} disabled={pending}>
            <PackageCheck className="h-3 w-3" aria-hidden />
            {pending ? "Creating…" : "Create order"}
          </button>
        )}
        {status === "sent" && <span className="text-[11px] text-muted">awaiting their answer</span>}
        {status === "rejected" && <span className="text-[11px] text-wine">declined · v{version + 1} is the next move</span>}
        {status === "superseded" && <span className="text-[11px] text-muted">replaced by a newer version</span>}
        {status === "expired" && <span className="text-[11px] text-muted">lapsed</span>}
      </div>
      {message && <p className="max-w-[28ch] text-right text-[10px] leading-snug text-wine">{message}</p>}
    </div>
  );
}
