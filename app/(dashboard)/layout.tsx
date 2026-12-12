import { AppSidebar } from "@/components/app-sidebar";
import PageContainer from "@/components/page-container";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import AppProvider from "@/context/app-provider";
import { TableLayoutProvider } from "@/context/table-layout-provider";
import type { AppData } from "@/types/app";
import { PropsWithChildren, Suspense } from "react";
import { useFetch } from "../actions";
import { redirect } from "next/navigation";
import { isStaffOnlyRejection } from "@/lib/auth/account-kind";
import { CLIENT_DASHBOARD_PATH } from "@/lib/auth/routes";
import { TooltipProvider } from "@radix-ui/react-tooltip";
import { SupportRuntime } from "@/components/platform-support/support-launcher";
import { ThemeAccountSync } from "@/components/themes/theme-account-sync";
import ClientViewOverlayHost from "@/components/clients/view-mode/client-view-overlay-host";
import { BrowserCloseLogout } from "@/components/login/browser-close-logout";
import { DemoBanner } from "@/components/demo/demo-banner";
import ClientLimitDialog from "@/components/subscription/client-limit-dialog";

export default async function DashboardLayout({ children }: PropsWithChildren) {
  const res = await useFetch({ url: "/user-settings" });
  // A subscriber session (customer portal login, e.g. from another tab) is not a staff session.
  if (isStaffOnlyRejection(res)) redirect(CLIENT_DASHBOARD_PATH);
  const initialData = res?.data as AppData;
  if (!initialData) redirect("/api/session-expired");
  return (
    <AppProvider initialData={initialData}>
      <ThemeAccountSync />
      <BrowserCloseLogout />
      <TableLayoutProvider>
        <SidebarProvider>
          <AppSidebar />
          <SidebarInset>
            {initialData.demo ? <DemoBanner demo={initialData.demo} /> : null}
            <SupportRuntime>
              <PageContainer>
                <TooltipProvider>
                  {children}
                  {/* Modal / drawer client view; Suspense because it reads the URL query (useSearchParams). */}
                  <Suspense fallback={null}>
                    <ClientViewOverlayHost />
                  </Suspense>
                  {/* Opened by any request refused at the subscription's client limit. */}
                  <ClientLimitDialog />
                </TooltipProvider>
              </PageContainer>
            </SupportRuntime>
          </SidebarInset>
        </SidebarProvider>
      </TableLayoutProvider>
    </AppProvider>
  );
}
