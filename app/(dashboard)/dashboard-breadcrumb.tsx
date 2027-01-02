"use client";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

/**
 * Maps route pathnames to menu translation keys (menu.*.title).
 * Keeps breadcrumb labels in sync with sidebar menu without hardcoding page names.
 */
const ROUTE_TO_MENU_KEY: Record<string, string> = {
  "/": "menu.dashboard.title",
  "/dashboard": "menu.dashboard.title",
  "/help": "help.title",
  "/videos": "help.videos_page.title",
  "/platform-support": "menu.platform_support.title",
  "/platform-support-admin": "menu.platform_support_inbox.title",
  "/platform-support-admin/login-support": "menu.platform_support_inbox.login_support",
  "/clients": "menu.clients.title",
  "/reports": "menu.reports.title",
  "/reports/income-expense": "menu.reports.income_expense.title",
  "/reports/funds": "menu.reports.funds.title",
  "/reports/invoices": "menu.reports.invoices.title",
  "/reports/invoice-due-zone": "menu.reports.invoice_due_zone.title",
  "/reports/payments": "menu.reports.payments.title",
  "/reports/expenses": "menu.reports.expenses.title",
  "/reports/product-in": "menu.reports.product_in.title",
  "/reports/product-out": "menu.reports.product_out.title",
  "/reports/new-clients": "menu.reports.new_client.title",
  "/client/tickets": "menu.tickets.title",
  "/client/invoices": "menu.invoice.title",
  "/client/pay": "menu.payment_due.title",
  "/client/payments": "menu.payments.title",
  "/client/traffic-report": "menu.traffic_report.title",
  "/client/router": "menu.my_router.title",
  "/client-maps": "menu.maps.client_maps.title",
  "/tj-box-maps": "menu.maps.tj_box_maps.title",
  "/tj-boxes": "menu.maps.tj_boxes.title",
  "/staff-locations": "menu.staffs.locations.title",
  "/invoices": "menu.invoice.title",
  "/my-bills": "menu.invoice.my_bills.title",
  "/invoice-types": "menu.invoice.type.title",
  "/payments": "menu.payments.title",
  "/products": "menu.products.title",
  "/products/reports": "menu.products.reports.title",
  "/product-categories": "menu.products.category.title",
  "/unit-types": "menu.products.unit_types.title",
  "/expenses": "menu.expense.title",
  "/expense-types": "menu.expense.types.title",
  "/tickets": "menu.support_tickets.title",
  "/subjects": "menu.support_tickets.subjects.title",
  "/tags": "menu.support_tickets.tags.title",
  "/resellers": "menu.resellers.title",
  "/communication-queue": "menu.communication.queue.title",
  "/communication-logs": "menu.communication.logs.title",
  "/sms-send": "menu.sms.send.title",
  "/sms-templates": "menu.sms.templates.title",
  "/networks": "menu.networks.title",
  "/devices": "menu.networks.devices.title",
  "/device-types": "menu.networks.device_type.title",
  "/olts": "menu.networks.olts.title",
  "/onus": "menu.networks.onus.title",
  "/client-routers": "menu.networks.client_routers.title",
  "/hotspot-zones": "hotspot.zone.title",
  "/hotspot-packages": "hotspot.package.title",
  "/hotspot-vouchers": "hotspot.voucher.title",
  "/hotspot-voucher-batches": "hotspot.voucher.batch.title",
  "/hotspot-sessions": "hotspot.session.title",
  "/hotspot-sales": "hotspot.sale.title",
  "/my-hotspot": "hotspot.owner.title",
  "/noc": "menu.noc.title",
  "/mikrotik-commands": "menu.mikrotik_commands.title",
  "/activity-logs": "menu.activity_logs.title",
  "/demo-requests": "menu.demo_requests.title",
  "/histories": "menu.history.title",
  "/zones": "menu.zones.title",
  "/sub-zones": "menu.zones.sub_zone.title",
  "/mikrotik-packages": "menu.packages.mikrotik_package.title",
  "/client-packages": "menu.packages.client_package.title",
  "/reseller-packages": "menu.packages.reseller_package.title",
  "/vendors": "menu.vendors.title",
  "/funds": "menu.funds.title",
  "/agents": "menu.agents.title",
  "/agent-transactions": "menu.agent_transactions.title",
  "/fund-transactions": "menu.funds.transaction.title",
  "/fund-statement": "menu.funds.statement.title",
  "/bkash-payments": "menu.payments.gateways.bkash_payments.title",
  "/staffs": "menu.staffs.title",
  "/salaries": "menu.staffs.salaries.title",
  "/my-wallets": "menu.wallets.my_wallets.title",
  "/client-wallets": "menu.wallets.client_wallets.title",
  "/users": "menu.users.title",
  "/companies": "menu.companies.title",
  "/subscription": "menu.subscription.title",
  "/company-subscriptions": "menu.subscription.companies",
  "/reseller-subscriptions": "menu.subscription.resellers",
  "/subscription-plans": "menu.subscription.plans",
  "/subscription-features": "menu.subscription.features",
  "/subscription-pricing-page": "menu.subscription.pricing_page",
  "/subscription-rollout": "menu.subscription.rollout",
  "/subscription-invoices": "menu.subscription.invoices",
  "/reseller-subscription-billing": "menu.resellers.subscription_billing",
  "/mikrotik-sync": "menu.mikrotik_sync.unified.title",
  "/roles": "menu.role_permission.roles.title",
  "/permissions": "menu.role_permission.permissions.title",
  "/settings/general": "menu.settings.general.title",
  "/settings/sms": "menu.settings.sms.title",
  "/settings/map": "menu.settings.map.title",
  "/settings/monitoring": "menu.settings.monitoring.title",
  "/telegram": "menu.communication.telegram.title",
  "/settings/olt": "menu.settings.olt.title",
  "/settings/notifications": "menu.settings.notifications.title",
  "/settings/invoice-print": "menu.settings.invoice_print.title",
  "/notifications": "menu.notifications.title",
  "/notice-board": "notices.inbox.title",
  "/help-management": "help.management.articles",
  "/help-management/categories": "help.management.categories",
  "/help-management/statistics": "help.stats.title",
  "/platform-notices": "notice_authoring.platform_title",
  "/platform-notices/create": "notice_authoring.create_title",
  "/platform-notices/rules": "notice_authoring.rules.title",
  "/my-notices": "notice_authoring.own_title",
  "/my-notices/create": "notice_authoring.create_title",
  "/system-health": "menu.system_health.title",
};

/**
 * Dynamic route patterns: pathname is matched against these when no exact
 * ROUTE_TO_MENU_KEY match is found. Use for routes with [id] or other params.
 */
const DYNAMIC_ROUTE_PATTERNS: { pattern: RegExp; key: string }[] = [
  { pattern: /^\/help\//, key: "help.title" },
  { pattern: /^\/videos\//, key: "help.videos_page.title" },
  { pattern: /^\/platform-support\/(issues|chats)\//, key: "menu.platform_support.title" },
  { pattern: /^\/platform-support-admin\/threads\//, key: "menu.platform_support_inbox.title" },
  { pattern: /^\/clients\/edit\/[^/]+$/, key: "client.edit_title" },
  { pattern: /^\/clients\/view\/[^/]+$/, key: "client.view_title" },
  { pattern: /^\/resellers\/edit\/[^/]+$/, key: "reseller.edit_title" },
  { pattern: /^\/resellers\/view\/[^/]+$/, key: "reseller.view_title" },
  { pattern: /^\/invoices\/edit\/[^/]+$/, key: "menu.invoice.title" },
  { pattern: /^\/staffs\/edit\/[^/]+$/, key: "menu.staffs.title" },
  { pattern: /^\/salaries\/edit\/[^/]+$/, key: "menu.staffs.salaries.title" },
  { pattern: /^\/olts\/view\/[^/]+$/, key: "olt.view_title" },
  { pattern: /^\/olts\/view\/[^/]+\/health$/, key: "olt.health_title" },
  { pattern: /^\/tickets\/view\/[^/]+$/, key: "ticket.view_title" },
  { pattern: /^\/(platform-notices|my-notices)\/edit\/[^/]+$/, key: "notice_authoring.edit_title" },
  { pattern: /^\/(platform-notices|my-notices)\/[^/]+$/, key: "notice_authoring.receipts.title" },
  { pattern: /^\/mikrotik-sync\/import\/[^/]+$/, key: "mikrotik_sync.import_title" },
];

/**
 * The page's title key: its own entry, then a dynamic pattern, then the nearest parent page
 * that has an entry (/clients/create → Clients). Dashboard only when no parent is known.
 */
export function getPageTitleKey(pathname: string): string {
  const normalized = pathname.replace(/\/$/, "") || "/";
  const exact = ROUTE_TO_MENU_KEY[normalized];
  if (exact) return exact;
  const dynamic = DYNAMIC_ROUTE_PATTERNS.find(({ pattern }) =>
    pattern.test(normalized)
  );
  if (dynamic) return dynamic.key;

  const segments = normalized.split("/");
  for (let end = segments.length - 1; end > 1; end--) {
    const parent = ROUTE_TO_MENU_KEY[segments.slice(0, end).join("/")];
    if (parent) return parent;
  }
  return "menu.dashboard.title";
}

function isDashboardRoute(pathname: string): boolean {
  const normalized = pathname.replace(/\/$/, "") || "/";
  return normalized === "/" || normalized === "/dashboard";
}

export function DashboardBreadcrumb() {
  const pathname = usePathname();
  const { t } = useTranslation();

  const { isDashboard, pageTitleKey } = useMemo(() => {
    const isDash = isDashboardRoute(pathname);
    const key = getPageTitleKey(pathname);
    return { isDashboard: isDash, pageTitleKey: key };
  }, [pathname]);
  const pageTitle = t(pageTitleKey);

  if (isDashboard) {
    return (
      <Breadcrumb className="hidden md:block">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbPage>{pageTitle}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    );
  }

  return (
    <Breadcrumb className="hidden md:block">
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link href="/dashboard">{t("menu.dashboard.title")}</Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage>{pageTitle}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}
