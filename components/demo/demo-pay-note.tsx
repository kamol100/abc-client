"use client";

import type { DemoNotice } from "@/types/app";
import { useTranslation } from "react-i18next";

/**
 * On a bill of the demo tenant: bKash runs in its sandbox, so the visitor needs the test
 * wallet, OTP and PIN to finish a payment.
 */
export function DemoPayNote({ demo }: { demo?: DemoNotice | null }) {
  const { t } = useTranslation();
  const sandbox = demo?.bkash_sandbox;
  if (!sandbox) return null;

  const rows: Array<[string, string]> = [
    [t("demo.pay.wallet"), sandbox.wallet],
    [t("demo.pay.otp"), sandbox.otp],
    [t("demo.pay.pin"), sandbox.pin],
  ];

  return (
    <div role="note" data-demo-pay-note className="space-y-2 rounded-2xl border border-dashed border-border bg-muted p-4 text-sm">
      <p className="font-semibold text-foreground">{t("demo.pay.title")}</p>
      <p className="text-xs text-muted-foreground">{t("demo.pay.note")}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-mono font-medium text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
