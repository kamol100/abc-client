/**
 * WHERE settings appear.
 *
 * A section is either a settings page (/settings/<name>) or a quick dialog
 * opened from the ⚙ button on a list page. Both have the same shape: a title,
 * a description and groups of setting keys in display order. A key may appear
 * in several sections; its value is shared.
 */

import { DASHBOARD_VISIBILITY_ITEMS } from "@/components/dashboard/dashboard-visibility";
import { TOP_BAR_SETTING_KEYS } from "@/components/top-bar/top-bar-icons";
import type { SettingKey } from "@/components/settings/registry/fields";
import { SETTINGS_PERMISSIONS } from "@/components/settings/registry/permissions";
import {
  LIST_PAGES,
  LIST_PAGE_IDS,
  NO_FILTER_PAGES,
  ROW_ACTION_PAGES,
  filterPositionKey,
  listSettingsSection,
  rowActionsKey,
  type ListPageId,
  type ListSettingsSectionName,
} from "@/components/data-table/toolbar/list-pages";

export type SettingsGroup = {
  /** Optional heading above the group (translation key). */
  title?: string;
  keys: SettingKey[];
  /** Only users with this permission see the group, on its page and in any ⚙ dialog. */
  permission?: string;
};

export type SettingsSection = {
  title: string;
  description: string;
  groups: SettingsGroup[];
  /** A settings page: only users with this permission may open it. ⚙ dialogs have none. */
  permission?: string;
  /** Section-wide rule: "sms-gateway" locks SMS sending switches until a gateway is active. */
  guard?: "sms-gateway";
  /** Shown when the user may see none of the settings (translation key). */
  emptyText?: string;
  /** A reseller's own page: only a reseller's staff may open it, and no permission is asked. */
  resellerOnly?: boolean;
};

const CLIENT_KEYS: SettingKey[] = [
  "client_next_id",
  "client_sid_prefix",
  "payment_deadline",
  "auto_inactive_client_invoice_due",
  "auto_inactive_client_termination_date",
  "auto_inactive_client_time",
  "auto_active_client_after_payment",
  "client_edit_open_on_new_tab",
  "create_invoice_billing_type_auto",
  "client_router_portal",
];

const PREFIX_KEYS = [
  "invoice_prefix",
  "pid_prefix",
  "expense_id_prefix",
  "tns_id_prefix",
  "product_code_prefix",
  "ticket_code_prefix",
] as const satisfies readonly SettingKey[];

const SMS_SECTION: SettingsSection = {
  title: "settings.sections.sms.title",
  description: "settings.sections.sms.description",
  permission: SETTINGS_PERMISSIONS.sms,
  guard: "sms-gateway",
  groups: [
    {
      title: "settings.groups.sms_message",
      permission: SETTINGS_PERMISSIONS.sms,
      keys: ["sms_client_name_length", "sms_linked_connections"],
    },
    {
      title: "settings.groups.sms_client_events",
      permission: SETTINGS_PERMISSIONS.smsClientEvents,
      keys: ["sms_after_client_create", "sms_after_client_activated", "sms_after_client_deactivated", "sms_after_payment_received"],
    },
    {
      title: "settings.groups.sms_invoices",
      permission: SETTINGS_PERMISSIONS.smsInvoices,
      keys: [
        "sms_after_manual_invoice_generate",
        "sms_after_auto_invoice_generate_client",
        "sms_after_auto_invoice_paid_from_wallet",
        "sms_auto_invoice_schedule",
      ],
    },
    {
      title: "settings.groups.due_reminders",
      permission: SETTINGS_PERMISSIONS.smsDueReminders,
      keys: [
        "sms_auto_invoice_due_reminder",
        "invoice_due_reminder_channel",
        "invoice_due_reminder_voice_campaign_name",
        "voice_call_invoice_reminder",
        "sms_invoice_reminder_before_day",
      ],
    },
  ],
};

const OLT_SECTION: SettingsSection = {
  title: "settings.sections.olt.title",
  description: "settings.sections.olt.description",
  permission: SETTINGS_PERMISSIONS.olt,
  groups: [{ keys: ["olt_poll_interval", "onu_rx_power_low_dbm", "olt_default_view"], permission: SETTINGS_PERMISSIONS.olt }],
};

const TELEGRAM_SECTION: SettingsSection = {
  title: "settings.sections.telegram.title",
  description: "settings.sections.telegram.description",
  groups: [{ keys: ["telegram_bot_token"] }],
};

/**
 * The page's own settings, shown above the filter setting in its ⚙ dialog.
 * A page not listed here has only the filter setting.
 */
const LIST_PAGE_GROUPS: Partial<Record<ListPageId, SettingsGroup[]>> = {
  clients: [{ keys: CLIENT_KEYS, permission: SETTINGS_PERMISSIONS.generalClients }],
  invoices: [
    { keys: ["invoice_prefix"], permission: SETTINGS_PERMISSIONS.generalIdPrefixes },
    { title: "settings.groups.pay_page", keys: ["pay_page_choose_bills"], permission: SETTINGS_PERMISSIONS.general },
  ],
  payments: [{ keys: ["pid_prefix"], permission: SETTINGS_PERMISSIONS.generalIdPrefixes }],
  expenses: [{ keys: ["expense_id_prefix"], permission: SETTINGS_PERMISSIONS.generalIdPrefixes }],
  fund_transactions: [{ keys: ["tns_id_prefix"], permission: SETTINGS_PERMISSIONS.generalIdPrefixes }],
  products: [{ keys: ["product_code_prefix"], permission: SETTINGS_PERMISSIONS.generalIdPrefixes }],
  tickets: [{ keys: ["ticket_code_prefix"], permission: SETTINGS_PERMISSIONS.generalIdPrefixes }],
  olts: OLT_SECTION.groups,
  telegram: TELEGRAM_SECTION.groups,
  notifications: [{ title: "settings.groups.notification_bell", keys: ["notification_bell_limit"] }],
};

/** The ⚙ dialog of a list page: its own settings, then how rows show their actions, then where its filter opens. */
function listSection(page: ListPageId): SettingsSection {
  const groups: SettingsGroup[] = [...(LIST_PAGE_GROUPS[page] ?? [])];
  if (ROW_ACTION_PAGES[page]) groups.push({ title: "settings.groups.row_actions", keys: [rowActionsKey(page)] });
  if (!NO_FILTER_PAGES.has(page)) groups.push({ title: "settings.groups.filter", keys: [filterPositionKey(page)] });
  return {
    title: LIST_PAGES[page],
    description: "settings.sections.list_page.description",
    groups,
  };
}

const LIST_SECTIONS = Object.fromEntries(
  LIST_PAGE_IDS.map((page) => [listSettingsSection(page), listSection(page)]),
) as Record<ListSettingsSectionName, SettingsSection>;

export const SECTIONS = {
  // ── Settings pages ─────────────────────────────────────────────────
  general: {
    title: "settings.sections.general.title",
    description: "settings.sections.general.description",
    permission: SETTINGS_PERMISSIONS.general,
    groups: [
      { title: "settings.groups.id_prefixes", keys: [...PREFIX_KEYS], permission: SETTINGS_PERMISSIONS.generalIdPrefixes },
      { title: "settings.groups.clients", keys: CLIENT_KEYS, permission: SETTINGS_PERMISSIONS.generalClients },
      { title: "settings.groups.books", keys: ["books_closed_until"], permission: SETTINGS_PERMISSIONS.generalBooks },
      // No block permission of its own: whoever may open the page may set it.
      { title: "settings.groups.security", keys: ["logout_on_browser_close", "session_expire_minutes"], permission: SETTINGS_PERMISSIONS.general },
      // Which header icons this company or reseller shows; the page permission sets them.
      { title: "settings.groups.top_bar", keys: [...TOP_BAR_SETTING_KEYS], permission: SETTINGS_PERMISSIONS.general },
    ],
  },
  dashboard: {
    title: "settings.sections.dashboard.title",
    description: "settings.sections.dashboard.description",
    emptyText: "settings.sections.dashboard.empty",
    permission: SETTINGS_PERMISSIONS.dashboard,
    groups: [{ keys: DASHBOARD_VISIBILITY_ITEMS.map((item) => item.settingKey), permission: SETTINGS_PERMISSIONS.dashboard }],
  },
  sms: SMS_SECTION,
  map: {
    title: "settings.sections.map.title",
    description: "settings.sections.map.description",
    permission: SETTINGS_PERMISSIONS.map,
    groups: [{ keys: ["gmap_api", "lat", "lon"], permission: SETTINGS_PERMISSIONS.map }],
  },
  monitoring: {
    title: "settings.sections.monitoring.title",
    description: "settings.sections.monitoring.description",
    permission: SETTINGS_PERMISSIONS.monitoring,
    groups: [
      { keys: ["device_monitor_interval", "device_monitor_fail_threshold"], permission: SETTINGS_PERMISSIONS.monitoring },
    ],
  },
  olt: OLT_SECTION,
  telegram: TELEGRAM_SECTION,
  // A reseller's own settings (/settings/my-settings): reseller staff holding its permission (an add-on).
  my_settings: {
    title: "settings.sections.my_settings.title",
    description: "settings.sections.my_settings.description",
    permission: SETTINGS_PERMISSIONS.mySettings,
    resellerOnly: true,
    groups: [{ keys: ["reseller_recharge_creates_invoice"], permission: SETTINGS_PERMISSIONS.mySettings }],
  },

  // ── ⚙ dialogs on list pages (one per LIST_PAGES id) ─────────────────
  ...LIST_SECTIONS,
} satisfies Record<string, SettingsSection>;

export type SectionName = keyof typeof SECTIONS;

/** All setting keys of a section, in display order. */
export function sectionKeys(section: SectionName): SettingKey[] {
  const config: SettingsSection = SECTIONS[section];
  return config.groups.flatMap((group) => group.keys);
}

/** The groups of a section the user may see (a group without a permission is open to all). */
export function permittedGroups(section: SectionName, hasPermission: (permission: string) => boolean): SettingsGroup[] {
  const config: SettingsSection = SECTIONS[section];
  return config.groups.filter((group) => !group.permission || hasPermission(group.permission));
}
