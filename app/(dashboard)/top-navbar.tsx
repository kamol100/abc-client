"use client";

import { DashboardBreadcrumb } from "@/app/(dashboard)/dashboard-breadcrumb";
import { LanguageSwitcher } from "@/components/language-switcher";
import ThemeCustomize from "@/components/theme-customizer";
import { Profile } from "@/components/profiles/profile";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { NoticeHeaderButton } from "@/components/notices/notice-header-button";
import { SystemHealthBadge } from "@/components/system-health/system-health-badge";
import { SupportLauncher } from "@/components/platform-support/support-launcher";
import { WalletBalanceButton } from "@/components/wallets/my-wallet";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@radix-ui/react-separator";
import { FC } from "react";
import { usePermissions } from "@/context/app-provider";
import { useTopBarIcon } from "@/components/top-bar/use-top-bar-icon";

export const TopNavbar: FC = () => {
  const { hasPermission } = usePermissions();
  // General settings → Top bar: the company (or the reseller, for its staff) picks the icons shown.
  const showSystemHealth = useTopBarIcon("systemHealth");
  const showNotices = useTopBarIcon("notices");
  const showNotifications = useTopBarIcon("notifications");
  const showSupport = useTopBarIcon("support");
  return (
    <header className="theme-header sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-2 border-b bg-background px-4 transition-[width,height] ease-linear group-has-[[data-collapsible=icon]]/sidebar-wrapper:h-12">
      <div className="flex min-w-0 items-center gap-2">
        <SidebarTrigger className="-ml-1 hidden md:flex" />
        <Separator orientation="vertical" className="mr-2 h-4 hidden md:block" />
        <DashboardBreadcrumb />
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {/* Phones have no room for it next to the wallet and language buttons; the menu has the page. */}
        {showSystemHealth && (
          <div className="hidden sm:block">
            <SystemHealthBadge />
          </div>
        )}
        {showNotices && <NoticeHeaderButton />}
        {showNotifications && hasPermission("notifications.access") && (
          <NotificationBell />
        )}
        {showSupport && <SupportLauncher />}
        <WalletBalanceButton />
        <LanguageSwitcher />
        <div className="hidden md:block">
          <ThemeCustomize />
        </div>
        <Profile />
      </div>
    </header>
  );
};
