import { useMemo } from "react";
import {
  Archive,
  Banknote,
  Building2,
  ChartColumn,
  ClipboardList,
  CircleDollarSign,
  CreditCard,
  FileBarChart,
  FileText,
  Handshake,
  Headset,
  HeartPulse,
  History,
  Inbox,
  Landmark,
  LayoutDashboard,
  LifeBuoy,
  Megaphone,
  Map,
  MapPin,
  Network,
  PackageOpen,
  Radio,
  Receipt,
  ScrollText,
  Settings,
  ShieldCheck,
  Store,
  UserCheck,
  UserCog,
  Users,
  Wallet,
  Wifi,
  type LucideIcon,
} from "lucide-react";
import { usePermissions, useProfile, useSetting, useSubscription } from "@/context/app-provider";
import { applyMenuLayout, parseMenuLayout } from "@/lib/menu/menu-layout";
import {
  MY_SETTINGS_PAGE,
  SETTINGS_ACCESS_PERMISSION,
  SETTINGS_PAGES,
  SETTINGS_PERMISSIONS,
} from "@/components/settings/registry/permissions";
import { isMenuFeatureLocked } from "@/lib/helper/helper";
import { useTranslation } from "react-i18next";

// ─── Types ────────────────────────────────────────────────────────────

interface MenuSubItemConfig {
  title: string;
  url: string;
  /** Left out for a link that needs no permission. */
  permission?: string;
  /** Child stays hidden unless the user also has one of these. Keeps a link from opening just because it now shares a parent with another group. */
  requiresAny?: string[];
  /** Subscription lock for this child when the parent group covers more than one feature. */
  feature?: string;
  /** Shown to reseller accounts only, e.g. the bills a reseller owes. */
  resellerOnly?: boolean;
  /** Shown to company accounts only, e.g. the company's view of its resellers. */
  companyOnly?: boolean;
  /** Hidden from an account that holds this permission (the platform bills others; nobody bills it). */
  hiddenWith?: string;
  /** Stays open when the group's feature is locked by the subscription, e.g. the account's own bills. */
  neverLocked?: boolean;
}

interface MenuItemConfig {
  id: number;
  title: string;
  url: string;
  icon: LucideIcon;
  permissions: string[];
  feature?: string;
  always?: boolean;
  hideForReseller?: boolean;
  items?: MenuSubItemConfig[];
}

export interface NavMenuItem {
  id: number;
  title: string;
  url: string;
  icon: LucideIcon;
  disabled?: boolean;
  items?: { title: string; url: string; disabled?: boolean }[];
}

export interface MenuAccess {
  hasPermission: (permission: string) => boolean;
  isReseller: boolean;
  isIndependentReferral?: boolean;
  subscriptionState?: string | null;
  disabledFeatures?: string[];
}

// ─── Menu Configuration ──────────────────────────────────────────────

const networkFeature = "network";
const networkGate = [
  "networks.access",
  "devices.access",
  "device-types.access",
  "olts.access",
  "onus.access",
];
const packageGate = ["packages.access", "resellers.access"];
const syncGate = ["mikrotik-sync.access"];

export function buildMenuConfig(t: (key: string) => string): MenuItemConfig[] {
  return [
    {
      id: 1,
      title: t("menu.dashboard.title"),
      url: "/dashboard",
      icon: LayoutDashboard,
      permissions: ["dashboard.access", "client.dashboard"],
    },
    {
      id: 2,
      title: t("menu.clients.title"),
      url: "/clients",
      icon: Users,
      permissions: ["clients.access"],
      feature: "clients",
    },
    {
      id: 13,
      title: t("menu.support_tickets.title"),
      url: "#",
      icon: LifeBuoy,
      permissions: ["tickets.access", "subjects.access", "tags.access"],
      feature: "support",
      items: [
        { title: t("menu.support_tickets.title"), url: "/tickets", permission: "tickets.access" },
        { title: t("menu.support_tickets.subjects.title"), url: "/subjects", permission: "subjects.access" },
        { title: t("menu.support_tickets.tags.title"), url: "/tags", permission: "tags.access" },
      ],
    },
    {
      id: 44,
      title: t("referral.platform_title"),
      url: "#",
      icon: CircleDollarSign,
      permissions: ["platform-referrals.access", "platform-referral-sellers.access"],
      items: [
        { title: t("referral.list"), url: "/platform-referrals", permission: "platform-referrals.access" },
        { title: t("referral.sellers"), url: "/platform-referral-sellers", permission: "platform-referral-sellers.access" },
      ],
    },
    {
      id: 39,
      title: t("menu.platform_support_inbox.title"),
      url: "/platform-support-admin",
      icon: Inbox,
      permissions: ["platform-support-admin.access"],
      items: [
        { title: t("menu.platform_support_inbox.issues"), url: "/platform-support-admin?kind=issue", permission: "platform-support-admin.access" },
        { title: t("menu.platform_support_inbox.chats"), url: "/platform-support-admin?kind=chat", permission: "platform-support-admin.access" },
        { title: t("menu.platform_support_inbox.login_support"), url: "/platform-support-admin/login-support", permission: "platform-support-admin.login-support" },
      ],
    },
    {
      id: 40,
      title: t("help.management.heading"),
      url: "#",
      icon: FileText,
      permissions: ["platform-help-admin.articles.access", "platform-help-admin.categories.access", "platform-help-admin.video-stats.access"],
      items: [
        { title: t("help.management.articles"), url: "/help-management", permission: "platform-help-admin.articles.access" },
        { title: t("help.management.categories"), url: "/help-management/categories", permission: "platform-help-admin.categories.access" },
        { title: t("help.stats.title"), url: "/help-management/statistics", permission: "platform-help-admin.video-stats.access" },
      ],
    },
    {
      id: 9,
      title: t("menu.invoice.title"),
      url: "#",
      icon: FileText,
      permissions: ["invoices.access", "invoice-types.access", "payments.access", "reseller-invoices.access"],
      feature: "billing",
      items: [
        { title: t("menu.invoice.title"), url: "/invoices", permission: "invoices.access" },
        // What another account billed this one. No permission and no feature: every account can read its own bills.
        { title: t("menu.invoice.my_bills.title"), url: "/my-bills", hiddenWith: "company-subscriptions.access", neverLocked: true },
        { title: t("menu.payments.title"), url: "/payments", permission: "payments.access" },
        { title: t("menu.invoice.type.title"), url: "/invoice-types", permission: "invoice-types.access" },
      ],
    },
    {
      id: 12,
      title: t("menu.expense.title"),
      url: "#",
      icon: CircleDollarSign,
      permissions: ["expenses.access", "expense-types.access"],
      feature: "finance",
      items: [
        { title: t("menu.expense.title"), url: "/expenses", permission: "expenses.access" },
        { title: t("menu.expense.types.title"), url: "/expense-types", permission: "expense-types.access" },
      ],
    },
    {
      id: 14,
      title: t("menu.resellers.title"),
      url: "/resellers",
      icon: UserCheck,
      permissions: ["resellers.access", "resellers.subscription-billing", "agents.access", "agent-transactions.access", "resellers.clients.report"],
      feature: "resellers",
      items: [
        { title: t("menu.resellers.title"), url: "/resellers", permission: "resellers.access" },
        { title: t("menu.resellers.subscription_billing"), url: "/reseller-subscription-billing", permission: "resellers.subscription-billing", companyOnly: true },
        { title: t("menu.agents.title"), url: "/agents", permission: "agents.access" },
        { title: t("menu.agent_transactions.title"), url: "/agent-transactions", permission: "agent-transactions.access" },
        { title: t("menu.reports.reseller_clients.title"), url: "/reports/reseller-clients", permission: "resellers.clients.report" },
      ],
    },
    {
      id: 17,
      title: t("menu.networks.title"),
      url: "#",
      icon: Network,
      permissions: [
        ...networkGate,
        "monitoring.summary",
        "mikrotik-command.access",
        "client-routers.setup",
        ...packageGate,
        ...syncGate,
      ],
      items: [
        { title: t("menu.networks.title"), url: "/networks", permission: "networks.access", requiresAny: networkGate, feature: networkFeature },
        { title: t("menu.noc.title"), url: "/noc", permission: "monitoring.summary", requiresAny: ["monitoring.summary"], feature: "olts" },
        { title: t("menu.mikrotik_sync.unified.title"), url: "/mikrotik-sync", permission: "mikrotik-sync.access", requiresAny: ["mikrotik-sync.access"], feature: networkFeature },
        { title: t("menu.mikrotik_commands.title"), url: "/mikrotik-commands", permission: "mikrotik-command.access", requiresAny: ["mikrotik-command.access"], feature: networkFeature },
        { title: t("menu.packages.mikrotik_package.title"), url: "/mikrotik-packages", permission: "mikrotik-packages.access", requiresAny: packageGate },
        { title: t("menu.packages.client_package.title"), url: "/client-packages", permission: "packages.access", requiresAny: packageGate },
        { title: t("menu.packages.reseller_package.title"), url: "/reseller-packages", permission: "resellers.access", requiresAny: packageGate },
        { title: t("menu.networks.devices.title"), url: "/devices", permission: "devices.access", requiresAny: networkGate, feature: networkFeature },
        { title: t("menu.networks.device_type.title"), url: "/device-types", permission: "device-types.access", requiresAny: networkGate, feature: networkFeature },
        { title: t("menu.networks.olts.title"), url: "/olts", permission: "olts.access", requiresAny: networkGate, feature: networkFeature },
        { title: t("menu.networks.onus.title"), url: "/onus", permission: "onus.access", requiresAny: networkGate, feature: networkFeature },
        // Remote control of client routers (TR-069): the setup page. An add-on with its own permission.
        { title: t("menu.networks.client_routers.title"), url: "/client-routers", permission: "client-routers.setup", requiresAny: ["client-routers.setup"] },
      ],
    },
    {
      // Wi-Fi hotspot zones: an add-on with its own permissions (HotspotAccess on the API).
      id: 48,
      title: t("menu.hotspot.title"),
      url: "#",
      icon: Wifi,
      permissions: ["hotspot-zones.access", "hotspot-packages.access", "hotspot-vouchers.access", "hotspot-sessions.access", "hotspot-sales.access"],
      feature: "hotspot",
      items: [
        // The zone owner's own screen: a reseller's staff, who have no Zones or Packages page.
        { title: t("menu.hotspot.owner.title"), url: "/my-hotspot", permission: "hotspot-vouchers.access", resellerOnly: true },
        { title: t("menu.hotspot.zones.title"), url: "/hotspot-zones", permission: "hotspot-zones.access" },
        { title: t("menu.hotspot.packages.title"), url: "/hotspot-packages", permission: "hotspot-packages.access" },
        { title: t("menu.hotspot.vouchers.title"), url: "/hotspot-vouchers", permission: "hotspot-vouchers.access" },
        { title: t("menu.hotspot.batches.title"), url: "/hotspot-voucher-batches", permission: "hotspot-vouchers.access" },
        { title: t("menu.hotspot.sessions.title"), url: "/hotspot-sessions", permission: "hotspot-sessions.access" },
        { title: t("menu.hotspot.sales.title"), url: "/hotspot-sales", permission: "hotspot-sales.access" },
      ],
    },
    {
      id: 21,
      title: t("menu.zones.title"),
      url: "#",
      icon: MapPin,
      permissions: ["zones.access", "sub-zones.access"],
      feature: "clients",
      items: [
        { title: t("menu.zones.title"), url: "/zones", permission: "zones.access" },
        { title: t("menu.zones.sub_zone.title"), url: "/sub-zones", permission: "sub-zones.access" },
      ],
    },
    {
      id: 8,
      title: t("menu.maps.title"),
      url: "#",
      icon: Map,
      permissions: ["clients.map"],
      items: [
        { title: t("menu.maps.client_maps.title"), url: "/client-maps", permission: "clients.map" },
        { title: t("menu.maps.tj_box_maps.title"), url: "/tj-box-maps", permission: "tj-boxes.map" },
        { title: t("menu.maps.tj_boxes.title"), url: "/tj-boxes", permission: "tj-boxes.access" },
      ],
    },
    {
      id: 15,
      title: t("menu.communication.title"),
      url: "#",
      icon: Radio,
      permissions: [
        "sms-send.access",
        "sms-templates.access",
        "telegram.access",
        "communication-queue.access",
        "communication-logs.access",
      ],
      feature: "sms",
      items: [
        { title: t("menu.sms.send.title"), url: "/sms-send", permission: "sms-send.access" },
        { title: t("menu.sms.templates.title"), url: "/sms-templates", permission: "sms-templates.access" },
        { title: t("menu.communication.telegram.title"), url: "/telegram", permission: "telegram.access" },
        { title: t("menu.communication.queue.title"), url: "/communication-queue", permission: "communication-queue.access" },
        { title: t("menu.communication.logs.title"), url: "/communication-logs", permission: "communication-logs.access" },
      ],
    },
    {
      id: 24,
      title: t("menu.funds.title"),
      url: "#",
      icon: Landmark,
      permissions: ["funds.access", "fund-transactions.access", "fund-transactions.statement"],
      feature: "finance",
      items: [
        { title: t("menu.funds.title"), url: "/funds", permission: "funds.access" },
        { title: t("menu.funds.transaction.title"), url: "/fund-transactions", permission: "fund-transactions.access" },
        { title: t("menu.funds.statement.title"), url: "/fund-statement", permission: "fund-transactions.statement" },
      ],
    },
    {
      id: 26,
      title: t("menu.wallets.title"),
      url: "#",
      icon: Wallet,
      permissions: ["wallets.access", "wallets.client"],
      feature: "finance",
      items: [
        { title: t("menu.wallets.my_wallets.title"), url: "/my-wallets", permission: "wallets.access" },
        { title: t("menu.wallets.client_wallets.title"), url: "/client-wallets", permission: "wallets.client" },
      ],
    },
    {
      id: 3,
      title: t("menu.reports.title"),
      url: "#",
      icon: FileBarChart,
      permissions: ["reports.access"],
      items: [
        { title: t("menu.reports.income_expense.title"), url: "/reports/income-expense", permission: "reports.access" },
        { title: t("menu.reports.funds.title"), url: "/reports/funds", permission: "funds.access" },
        { title: t("menu.reports.invoices.title"), url: "/reports/invoices", permission: "invoices.access" },
        { title: t("menu.reports.invoice_due_zone.title"), url: "/reports/invoice-due-zone", permission: "reports.invoice-due-zone" },
        { title: t("menu.reports.payments.title"), url: "/reports/payments", permission: "payments.access" },
        { title: t("menu.reports.expenses.title"), url: "/reports/expenses", permission: "expenses.access" },
        { title: t("menu.reports.product_in.title"), url: "/reports/product-in", permission: "products-in.report" },
        { title: t("menu.reports.product_out.title"), url: "/reports/product-out", permission: "products-in.report" },
        { title: t("menu.reports.new_client.title"), url: "/reports/new-clients", permission: "reports.access" },
        { title: t("menu.reports.btrc.title"), url: "/reports/btrc", permission: "reports.access" },
      ],
    },
    {
      id: 11,
      title: t("menu.products.title"),
      url: "#",
      icon: PackageOpen,
      permissions: ["products.access", "product-categories.access", "products-in.report", "unit-types.access"],
      feature: "inventory",
      items: [
        { title: t("menu.products.title"), url: "/products", permission: "products.access" },
        { title: t("menu.products.reports.title"), url: "/products/reports", permission: "products-in.report" },
        { title: t("menu.products.category.title"), url: "/product-categories", permission: "product-categories.access" },
        { title: t("menu.products.unit_types.title"), url: "/unit-types", permission: "unit-types.access" },
      ],
    },
    {
      id: 23,
      title: t("menu.vendors.title"),
      url: "/vendors",
      icon: Store,
      permissions: ["vendors.access"],
      feature: "inventory",
    },
    {
      id: 25,
      title: t("menu.staffs.title"),
      url: "#",
      icon: UserCog,
      permissions: ["staffs.access", "salaries.access", "staff-locations.access"],
      feature: "hr",
      items: [
        { title: t("menu.staffs.title"), url: "/staffs", permission: "staffs.access" },
        { title: t("menu.staffs.salaries.title"), url: "/salaries", permission: "salaries.access" },
        { title: t("menu.staffs.locations.title"), url: "/staff-locations", permission: "staff-locations.access" },
      ],
    },
    {
      id: 19,
      title: t("menu.activity_logs.title"),
      url: "/activity-logs",
      icon: ScrollText,
      permissions: ["activity-logs.access"],
    },
    {
      id: 20,
      title: t("menu.history.title"),
      url: "/histories",
      icon: History,
      permissions: ["histories.access"],
    },
    {
      id: 27,
      title: t("menu.users.title"),
      url: "/users",
      icon: Users,
      permissions: ["users.access"],
    },
    {
      id: 30,
      title: t("menu.role_permission.title"),
      url: "#",
      icon: ShieldCheck,
      permissions: ["roles.access", "permissions.access"],
      feature: "core",
      items: [
        { title: t("menu.role_permission.roles.title"), url: "/roles", permission: "roles.access" },
        { title: t("menu.role_permission.permissions.title"), url: "/permissions", permission: "permissions.access" },
      ],
    },
    {
      id: 10,
      title: t("menu.payments.gateways.title"),
      url: "#",
      icon: Banknote,
      permissions: ["payment-gateways.access", "bkash-payments.access"],
      feature: "billing",
      items: [
        { title: t("menu.payments.gateways.gateway.title"), url: "/payment-gateways", permission: "payment-gateways.access" },
        { title: t("menu.payments.gateways.bkash_payments.title"), url: "/bkash-payments", permission: "bkash-payments.access" },
      ],
    },
    {
      id: 36,
      title: t("menu.subscription.title"),
      url: "/subscription",
      icon: CreditCard,
      permissions: [],
      always: true,
    },
    {
      id: 28,
      title: t("menu.companies.title"),
      url: "/companies",
      icon: Building2,
      permissions: ["companies.access"],
    },
    {
      id: 32,
      title: t("menu.demo_requests.title"),
      url: "/demo-requests",
      icon: ClipboardList,
      permissions: ["demo-requests.access"],
    },
    {
      id: 35,
      title: t("menu.archived_clients.title"),
      url: "/archived-clients",
      icon: Archive,
      permissions: ["archived-clients.access"],
      feature: "clients",
    },
    {
      id: 34,
      title: t("menu.subscription.title"),
      url: "#",
      icon: CreditCard,
      permissions: ["subscription-plans.access", "features.access", "company-subscriptions.access", "pricing-features.access"],
      items: [
        { title: t("menu.subscription.companies"), url: "/company-subscriptions", permission: "company-subscriptions.access" },
        { title: t("menu.subscription.resellers"), url: "/reseller-subscriptions", permission: "company-subscriptions.access" },
        { title: t("menu.subscription.invoices"), url: "/subscription-invoices", permission: "company-subscriptions.access" },
        { title: t("menu.subscription.rollout"), url: "/subscription-rollout", permission: "company-subscriptions.access" },
        { title: t("menu.subscription.plans"), url: "/subscription-plans", permission: "subscription-plans.access" },
        { title: t("menu.subscription.features"), url: "/subscription-features", permission: "features.access" },
        { title: t("menu.subscription.pricing_page"), url: "/subscription-pricing-page", permission: "pricing-features.access" },
      ],
    },
    {
      id: 46,
      title: t("menu.notices.platform"),
      url: "#",
      icon: Megaphone,
      permissions: ["platform-notices.access", "platform-notices.rules"],
      items: [
        { title: t("menu.notices.platform_list"), url: "/platform-notices", permission: "platform-notices.access" },
        { title: t("menu.notices.rules"), url: "/platform-notices/rules", permission: "platform-notices.rules" },
      ],
    },
    {
      id: 47,
      title: t("menu.notices.own"),
      url: "/my-notices",
      icon: Megaphone,
      permissions: ["notices.access"],
    },
    {
      id: 38,
      title: t("menu.platform_support.title"),
      url: "/platform-support",
      icon: Headset,
      permissions: ["platform-support.access"],
      items: [
        { title: t("menu.platform_support.issues"), url: "/platform-support?kind=issue", permission: "platform-support.access" },
        { title: t("menu.platform_support.chats"), url: "/platform-support?kind=chat", permission: "platform-support.access" },
        { title: t("help.title"), url: "/help", permission: "platform-support.access" },
        { title: t("help.videos_page.title"), url: "/videos", permission: "platform-support.access" },
      ],
    },
    {
      id: 43,
      title: t("referral.title"),
      url: "/referrals",
      icon: Handshake,
      permissions: ["referrals.access"],
    },
    {
      id: 45,
      title: t("menu.system_health.title"),
      url: "/system-health",
      icon: HeartPulse,
      permissions: ["system-health.access"],
    },
    {
      id: 31,
      title: t("menu.settings.title"),
      url: "#",
      icon: Settings,
      permissions: [...SETTINGS_PAGES.map((page) => page.permission), MY_SETTINGS_PAGE.permission],
      feature: "core",
      // One permission per settings page. Every page but the menu layout also reads the company settings.
      items: [
        ...SETTINGS_PAGES.map((page) => ({
          title: t(page.title),
          url: page.url,
          permission: page.permission,
          ...(page.permission === SETTINGS_PERMISSIONS.menuLayout ? {} : { requiresAny: [SETTINGS_ACCESS_PERMISSION] }),
        })),
        // A reseller's own settings: reseller staff holding its permission, an add-on the platform controls.
        { title: t(MY_SETTINGS_PAGE.title), url: MY_SETTINGS_PAGE.url, permission: MY_SETTINGS_PAGE.permission, resellerOnly: true },
      ],
    },
    {
      id: 4,
      title: t("menu.tickets.title"),
      url: "/client/tickets",
      icon: Headset,
      permissions: [],
    },
    {
      id: 5,
      title: t("menu.invoice.title"),
      url: "/client/invoices",
      icon: FileText,
      permissions: [],
    },
    {
      id: 6,
      title: t("menu.payment_due.title"),
      url: "/client/pay",
      icon: Receipt,
      permissions: [],
    },
    {
      id: 7,
      title: t("menu.payments.title"),
      url: "/client/payments",
      icon: Banknote,
      permissions: [],
    },
    {
      id: 37,
      title: t("menu.traffic_report.title"),
      url: "/client/traffic-report",
      icon: ChartColumn,
      permissions: [],
    },
  ];
}

function childIsLocked(access: MenuAccess, feature?: string): boolean {
  return isMenuFeatureLocked(access.subscriptionState, access.disabledFeatures, feature);
}

function childIsPermitted(access: MenuAccess, sub: MenuSubItemConfig): boolean {
  if (sub.resellerOnly && !access.isReseller) return false;
  if (sub.companyOnly && access.isReseller) return false;
  if (sub.hiddenWith && access.hasPermission(sub.hiddenWith)) return false;
  if (sub.permission && !access.hasPermission(sub.permission)) return false;
  if (!sub.requiresAny) return true;
  return sub.requiresAny.some((permission) => access.hasPermission(permission));
}

export function selectMenuItems(menuConfig: MenuItemConfig[], access: MenuAccess): NavMenuItem[] {
  return menuConfig.reduce<NavMenuItem[]>((acc, config) => {
    if (access.isIndependentReferral && config.url !== "/referrals") return acc;
    if (config.hideForReseller && access.isReseller) return acc;

    const parentLocked = !access.isIndependentReferral && childIsLocked(access, config.feature);
    const anyChildLocked = config.items?.some((sub) => childIsLocked(access, sub.feature)) ?? false;
    const hasAccess =
      config.always ||
      parentLocked ||
      anyChildLocked ||
      config.permissions.some((permission) => access.hasPermission(permission)) ||
      // A child that needs no permission opens its group by itself.
      (config.items?.some((sub) => !sub.permission && childIsPermitted(access, sub)) ?? false);
    if (!hasAccess) return acc;

    if (!config.items) {
      acc.push({
        id: config.id,
        title: config.title,
        url: config.url,
        icon: config.icon,
        disabled: parentLocked,
      });
      return acc;
    }

    const visibleSubItems = config.items.flatMap((sub) => {
      const locked = !sub.neverLocked && (parentLocked || childIsLocked(access, sub.feature));
      if (!locked && !childIsPermitted(access, sub)) return [];
      return [{ title: sub.title, url: sub.url, disabled: locked }];
    });
    if (visibleSubItems.length === 0) return acc;

    acc.push({
      id: config.id,
      title: config.title,
      url: config.url,
      icon: config.icon,
      disabled: visibleSubItems.every((sub) => sub.disabled),
      items: visibleSubItems,
    });
    return acc;
  }, []);
}

// ─── Hook ─────────────────────────────────────────────────────────────

/** The staff sidebar. withLayout false gives the default order and icons (the menu editor's baseline). */
export function useMenuItems({ withLayout = true }: { withLayout?: boolean } = {}): NavMenuItem[] {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const { subscription } = useSubscription();
  const { profile } = useProfile();
  const isReseller = !!profile?.reseller;
  const isIndependentReferral = profile?.referral_seller_type === "independent";
  // The order and icons a company or reseller admin saved (Settings → Sidebar menu). It
  // arrives with /user-settings, so the sidebar paints in its saved order with no jump.
  const savedLayout = useSetting("menu_layout");

  return useMemo(
    () =>
      applyMenuLayout(
        selectMenuItems(buildMenuConfig(t), {
          hasPermission,
          isReseller,
          isIndependentReferral,
          subscriptionState: subscription?.state,
          disabledFeatures: subscription?.disabled_features,
        }),
        withLayout ? parseMenuLayout(savedLayout) : null,
      ),
    [t, hasPermission, subscription, isReseller, isIndependentReferral, savedLayout, withLayout],
  );
}
