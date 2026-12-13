"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import MyButton from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import { clientLimitMessage, onClientLimit, type ClientLimitNotice } from "@/lib/subscription/client-limit";

/**
 * "Client limit reached", opened by any request the API refuses with `client_limit_reached`
 * (client form, restore, switch to a reseller, router import). Mounted once, in the dashboard layout.
 */
export default function ClientLimitDialog() {
  const { t } = useTranslation();
  const router = useRouter();
  const [notice, setNotice] = useState<ClientLimitNotice | null>(null);

  useEffect(() => onClientLimit(setNotice), []);

  // The API's message names the plan, the limit and, when there is one, the next slab and its price.
  const message = notice ? clientLimitMessage(notice) : null;

  return (
    <MyDialog
      size="md"
      title="subscription.limit.dialog_title"
      open={notice !== null}
      onOpenChange={(open) => {
        if (!open) setNotice(null);
      }}
      footer={({ close }) => (
        <>
          <MyButton type="button" variant="outline" icon={false} title="subscription.limit.close" onClick={close} />
          <MyButton
            type="button"
            icon={false}
            title="subscription.limit.see_plans"
            onClick={() => {
              setNotice(null);
              router.push("/subscription");
            }}
          />
        </>
      )}
    >
      {notice && message ? (
        <div className="space-y-3 text-sm">
          <p>{t(message.key, { ...message.values, defaultValue: notice.message ?? "" })}</p>
          <p className="text-muted-foreground">{t("subscription.limit.dialog_hint")}</p>
        </div>
      ) : null}
    </MyDialog>
  );
}
