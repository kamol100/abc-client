"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Clock, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

const AUTO_HIDE_MS = 15_000;

export default function BkashPaymentResultNotice() {
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const result = searchParams.get("payment");
  // "processing": bKash has the money and it is still being recorded.
  const processing = result === "processing";
  const visible = result === "success" || processing;
  const [hidden, setHidden] = useState(false);
  const dismissRef = useRef<() => void>(() => undefined);

  const dismiss = useCallback(() => {
    setHidden(true);
    const params = new URLSearchParams(searchParams.toString());
    if (!params.has("payment")) return;
    params.delete("payment");
    const next = params.size > 0 ? `${pathname}?${params.toString()}` : pathname;
    router.replace(next, { scroll: false });
  }, [pathname, router, searchParams]);

  dismissRef.current = dismiss;

  useEffect(() => {
    if (!visible) setHidden(false);
  }, [visible]);

  useEffect(() => {
    // The processing notice stays until dismissed: it tells the payer not to pay again.
    if (!visible || processing) return;
    const timer = window.setTimeout(() => dismissRef.current(), AUTO_HIDE_MS);
    return () => window.clearTimeout(timer);
  }, [visible, processing]);

  if (!visible || hidden) return null;

  return (
    <div
      role="status"
      className={cn(
        "flex items-center gap-2 rounded-md border px-4 py-3 text-sm",
        processing
          ? "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400"
          : "border-green-900/30 bg-green-900/10 text-green-600",
      )}
    >
      {processing ? (
        <Clock className="size-4 shrink-0" aria-hidden />
      ) : (
        <CheckCircle2 className="size-4 shrink-0" aria-hidden />
      )}
      <p className="flex-1">{t(processing ? "pay.bkash.processing" : "pay.bkash.success")}</p>
      <button
        type="button"
        onClick={dismiss}
        aria-label={t("pay.bkash.dismiss")}
        className="inline-flex size-6 shrink-0 items-center justify-center rounded-md hover:bg-green-900/10"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
