import { ClientSidebar } from "@/components/client-area/client-sidebar";
import { ClientTopNavbar } from "@/components/client-area/client-top-navbar";
import PageContainer from "@/components/page-container";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import AppProvider from "@/context/app-provider";
import { TableLayoutProvider } from "@/context/table-layout-provider";
import { CLIENT_LOGIN_PATH } from "@/lib/auth/routes";
import type { AppData } from "@/types/app";
import { TooltipProvider } from "@radix-ui/react-tooltip";
import { redirect } from "next/navigation";
import { PropsWithChildren } from "react";
import { useFetch } from "../actions";
import { NoticeFeedProvider } from "@/components/notices/notice-feed-provider";
import { NoticeHost } from "@/components/notices/notice-host";
import { isNoticeFeed } from "@/components/notices/notice-types";

export default async function ClientDashboardLayout({ children }: PropsWithChildren) {
  // The client's notices come with the page, so the banner is in the first paint.
  const [res, noticeRes] = await Promise.all([
    useFetch({ url: "/client-profile" }),
    useFetch({ url: "/client-notice-board" }),
  ]);
  const initialData = res?.data as AppData;
  if (!initialData) redirect(`/api/session-expired?to=${CLIENT_LOGIN_PATH}`);
  const initialNotices = noticeRes?.success && isNoticeFeed(noticeRes.data) ? noticeRes.data : null;
  return (
    <AppProvider initialData={initialData}>
      <TableLayoutProvider>
        <NoticeFeedProvider audience="client" initialFeed={initialNotices}>
          <SidebarProvider>
            <ClientSidebar />
            <SidebarInset>
              <PageContainer navbar={ClientTopNavbar}>
                <TooltipProvider>
                  <NoticeHost>{children}</NoticeHost>
                </TooltipProvider>
              </PageContainer>
            </SidebarInset>
          </SidebarProvider>
        </NoticeFeedProvider>
      </TableLayoutProvider>
    </AppProvider>
  );
}
