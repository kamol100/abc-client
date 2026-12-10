import { Suspense } from "react";
import { Metadata } from "next";
import { t } from "@/lib/i18n/server";
import SystemHealthView from "@/components/system-health/system-health-view";

export const metadata: Metadata = {
  title: t("system_health.title"),
};

export default function SystemHealthPage() {
  // The view reads ?company_id (the platform opening a tenant's report).
  return (
    <Suspense>
      <SystemHealthView />
    </Suspense>
  );
}
