"use client";

import { useTranslation } from "react-i18next";
import MyButton from "@/components/my-button";

/** A request of the Subscription page failed: says so, with a way to try again. */
export default function LoadFailed({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { t } = useTranslation();

  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm">
      <span>{t(message)}</span>
      <MyButton type="button" variant="outline" size="sm" icon={false} title="subscription.retry" onClick={onRetry} />
    </div>
  );
}
