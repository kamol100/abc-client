import { LoginForm } from "@/components/login/login-form";
import { fetchHostName } from "@/app/layout";
import { getCompanyPublicData, getPublicData } from "@/lib/api/api";
import { resolveApiAssetUrlWithFallback } from "@/lib/helper/helper";
import { Suspense } from "react";
import { LoginSupportWindow } from "@/components/login-support/login-support-window";
import type { PublicLoginSupport } from "@/components/login-support/login-support-model";

function LoginFormFallback() {
  return (
    <div className="min-h-[400px] min-w-[400px] animate-pulse rounded-lg bg-muted-foreground/10" />
  );
}

const DEFAULT_LOGO = "/static/logo.png";

/** The platform's help window for this login page, or null when it is off or cannot be read. */
async function getLoginSupport(host: string | null | undefined): Promise<PublicLoginSupport | null> {
  if (!host) return null;
  try {
    const payload = (await getPublicData(`/public/login-support?host=${encodeURIComponent(host)}`, {
      // A changed setting reaches login pages within a minute.
      next: { revalidate: 60 },
    })) as { success?: boolean; data?: PublicLoginSupport };
    return payload?.success && payload.data?.enabled ? payload.data : null;
  } catch {
    return null;
  }
}

export default async function AdminLoginPage() {
  const host = await fetchHostName();
  const [company, loginSupport] = await Promise.all([getCompanyPublicData(host), getLoginSupport(host)]);
  const companyLogoUrl = resolveApiAssetUrlWithFallback(company.logo, DEFAULT_LOGO);

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted p-6 md:p-10">
      <Suspense fallback={<LoginFormFallback />}>
        <LoginForm companyLogoUrl={companyLogoUrl} companyName={company.name} />
      </Suspense>
      {loginSupport && <LoginSupportWindow config={loginSupport} />}
    </div>
  );
}
