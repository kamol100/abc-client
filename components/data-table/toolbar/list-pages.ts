import type { RowActionsStyle } from "@/components/data-table/row-actions/row-actions-style";

/**
 * Company list pages.
 *
 * Each id gives its table toolbar a ⚙ settings dialog (settings section `list_<id>`)
 * holding the page's company settings:
 *   - `filter_position_<id>`: where the desktop filter opens (pages with a filter,
 *     i.e. every page not in NO_FILTER_PAGES), and
 *   - `row_actions_<id>`: how each row shows its actions (pages in ROW_ACTION_PAGES).
 *
 * To add a list page: add one line here (id → title translation key), add it to
 * ROW_ACTION_PAGES and/or NO_FILTER_PAGES as it applies, then pass `page: "<id>"`
 * in the table's toolbar config. Its settings, dialog and translations follow from
 * these entries (see settings/registry).
 */
export const LIST_PAGES = {
  activity_logs: "activity_log.title_plural",
  agent_transactions: "agent_transaction.title_plural",
  agents: "agent.title_plural",
  archived_clients: "archived_client.title_plural",
  bkash_payments: "bkash_payment.title_plural",
  client_invoices: "invoice.client_history.title",
  client_packages: "package.title_plural_client",
  client_wallets: "wallet.client_wallet_title",
  clients: "client.title_plural",
  communication_logs: "communication_log.title_plural",
  communication_queue: "communication_queue.title_plural",
  communication_queue_archive: "communication_queue.archive.title",
  companies: "company.title_plural",
  company_subscriptions: "subscription.company.title",
  reseller_subscriptions: "subscription.reseller.title",
  demo_requests: "admin_demo_request.title_plural",
  device_types: "device_type.title_plural",
  devices: "device.title_plural",
  expense_types: "expense_type.title_plural",
  expenses: "expense.title_plural",
  fund_transactions: "fund_transaction.title_plural",
  funds: "fund.title_plural",
  help_articles: "help.management.articles",
  help_categories: "help.management.categories",
  histories: "history.title_plural",
  hotspot_packages: "hotspot.package.title",
  hotspot_sales: "hotspot.sale.title",
  hotspot_sessions: "hotspot.session.title",
  hotspot_voucher_batches: "hotspot.voucher.batch.title",
  hotspot_vouchers: "hotspot.voucher.title",
  hotspot_zones: "hotspot.zone.title",
  invoice_types: "invoice_type.title_plural",
  invoices: "invoice.title_plural",
  mikrotik_packages: "mikrotik_package.title_plural",
  mikrotik_sync: "mikrotik_sync.title_plural",
  my_wallets: "wallet.my_wallet_title",
  networks: "network.title_plural",
  notifications: "notifications.title",
  olts: "olt.title_plural",
  onus: "onu.title_plural",
  payment_gateways: "payment_gateway.title_plural",
  payments: "payment.title_plural",
  platform_referrals: "referral.platform_title",
  platform_support: "platform_support.title",
  platform_support_inbox: "platform_support.inbox.title",
  product_categories: "product_category.title_plural",
  product_movements: "product_movement.title",
  product_reports: "product_reports.title",
  products: "product.title_plural",
  referral_sellers: "referral.sellers",
  referrals: "referral.title",
  reseller_bills: "reseller_bill.title",
  reseller_packages: "package.title_plural_reseller",
  resellers: "reseller.title_plural",
  roles: "role.title_plural",
  salaries: "salary.title",
  sms_templates: "sms_template.title_plural",
  staffs: "staff.title",
  sub_zones: "sub_zone.title",
  subjects: "subject.title_plural",
  subscription_features: "subscription.feature.title",
  subscription_invoices: "subscription.invoices.title",
  subscription_plans: "subscription.plan.title",
  tags: "tag.title_plural",
  telegram: "telegram.title_plural",
  tickets: "ticket.title_plural",
  tj_boxes: "tj_box.title_plural",
  unit_types: "unit_type.title_plural",
  users: "user.title_plural",
  vendors: "vendor.title_plural",
  zones: "zone.title",
} as const;

export type ListPageId = keyof typeof LIST_PAGES;

export const LIST_PAGE_IDS = Object.keys(LIST_PAGES) as ListPageId[];

/**
 * Pages without a filter position setting: their table has no filter, or its filter
 * stays inline on purpose (platform support). Their ⚙ holds only their other settings.
 */
export const NO_FILTER_PAGES: ReadonlySet<ListPageId> = new Set<ListPageId>([
  "client_packages",
  "client_wallets",
  "companies",
  "company_subscriptions",
  "reseller_subscriptions",
  "demo_requests",
  "device_types",
  "expense_types",
  "help_articles",
  "help_categories",
  "invoice_types",
  "payment_gateways",
  "platform_referrals",
  "platform_support",
  "platform_support_inbox",
  "product_categories",
  "referral_sellers",
  "referrals",
  "reseller_bills",
  "reseller_packages",
  "roles",
  "salaries",
  "sms_templates",
  "staffs",
  "sub_zones",
  "subjects",
  "subscription_features",
  "subscription_invoices",
  "subscription_plans",
  "tags",
  "unit_types",
  "zones",
]);

/** Pages with a filter, and so a `filter_position_<id>` setting. */
export const FILTER_PAGE_IDS = LIST_PAGE_IDS.filter((page) => !NO_FILTER_PAGES.has(page));

/**
 * Pages whose rows have actions, with the style each had before the setting
 * existed. It stays the default until the company picks another.
 */
export const ROW_ACTION_PAGES: Partial<Record<ListPageId, RowActionsStyle>> = {
  activity_logs: "icons",
  agents: "icons",
  archived_clients: "dropdown",
  bkash_payments: "icons",
  client_packages: "icons",
  client_wallets: "icons",
  clients: "dropdown",
  communication_logs: "icons",
  communication_queue: "icons",
  communication_queue_archive: "icons",
  companies: "icons",
  company_subscriptions: "icons",
  reseller_subscriptions: "icons",
  demo_requests: "icons",
  device_types: "icons",
  devices: "icons",
  expense_types: "icons",
  expenses: "icons",
  fund_transactions: "icons",
  funds: "icons",
  help_articles: "icons",
  help_categories: "icons",
  hotspot_packages: "icons",
  hotspot_sales: "icons",
  hotspot_sessions: "icons",
  hotspot_voucher_batches: "icons",
  hotspot_vouchers: "icons",
  hotspot_zones: "icons",
  invoice_types: "icons",
  invoices: "icons",
  mikrotik_packages: "icons",
  mikrotik_sync: "icons",
  networks: "icons",
  notifications: "icons",
  olts: "icons",
  onus: "dropdown",
  payment_gateways: "icons",
  payments: "icons",
  platform_referrals: "icons",
  platform_support: "icons",
  platform_support_inbox: "icons",
  product_categories: "icons",
  product_movements: "icons",
  product_reports: "icons",
  products: "icons",
  referral_sellers: "icons",
  referrals: "icons",
  reseller_bills: "icons",
  reseller_packages: "icons",
  resellers: "dropdown",
  roles: "icons",
  salaries: "icons",
  sms_templates: "icons",
  staffs: "icons",
  sub_zones: "icons",
  subjects: "icons",
  subscription_features: "icons",
  subscription_invoices: "icons",
  subscription_plans: "icons",
  tags: "icons",
  telegram: "icons",
  tickets: "icons",
  tj_boxes: "icons",
  unit_types: "icons",
  users: "icons",
  vendors: "icons",
  zones: "icons",
};

export const ROW_ACTION_PAGE_IDS = (Object.keys(ROW_ACTION_PAGES) as ListPageId[]).filter(
  (page) => ROW_ACTION_PAGES[page] !== undefined,
);

export type RowActionsSettingKey = `row_actions_${ListPageId}`;

export function rowActionsKey(page: ListPageId): RowActionsSettingKey {
  return `row_actions_${page}`;
}

/** Desktop filter: "inline" replaces the toolbar while open; "below" opens a panel under it. */
export type FilterPosition = "inline" | "below";

export const FILTER_POSITIONS: readonly FilterPosition[] = ["inline", "below"];

export const DEFAULT_FILTER_POSITION: FilterPosition = "inline";

export type FilterPositionSettingKey = `filter_position_${ListPageId}`;

export function filterPositionKey(page: ListPageId): FilterPositionSettingKey {
  return `filter_position_${page}`;
}

export type ListSettingsSectionName = `list_${ListPageId}`;

export function listSettingsSection(page: ListPageId): ListSettingsSectionName {
  return `list_${page}`;
}

/** A stored value → a position. Anything unknown is the default. */
export function toFilterPosition(raw: unknown): FilterPosition {
  return raw === "below" ? "below" : DEFAULT_FILTER_POSITION;
}
