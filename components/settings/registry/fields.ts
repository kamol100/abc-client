/**
 * EVERY company setting, defined once.
 *
 * The key is the name the API stores. The label is always the translation
 * `settings.fields.<key>.label` (and `.placeholder` for empty text/dropdowns).
 *
 * To add a setting:
 *   1. add one line below with toggle(), select(), text() or number(),
 *   2. put its key in a section in sections.ts (a page or a ⚙ dialog),
 *   3. add `settings.fields.<key>.label` to public/lang/en.json and bn.json.
 * How it is shown, read and saved all follows from this one entry.
 */

import {
  DASHBOARD_VISIBILITY_ITEMS,
  isDashboardItemVisible,
  type DashboardVisibilitySettingKey,
} from "@/components/dashboard/dashboard-visibility";
import { date, number, select, text, toggle, type SelectSetting, type SettingDefinition, type ToggleSetting } from "@/components/settings/registry/define";
import {
  CLIENT_AUTO_INACTIVE_TIME_OPTIONS,
  CLIENT_AUTO_INACTIVE_TIME_RANGE,
  MONITOR_FAIL_THRESHOLD_OPTIONS,
  MONITOR_INTERVAL_OPTIONS,
  OLT_POLL_INTERVAL_OPTIONS,
  OLT_DEFAULT_VIEW_OPTIONS,
  ONU_RX_LOW_DBM_RANGE,
  PAYMENT_DEADLINE_OPTIONS,
  PAYMENT_DEADLINE_RANGE,
  REMINDER_CHANNEL_OPTIONS,
  REMINDER_DAY_OPTIONS,
  SMS_CLIENT_NAME_LENGTH,
  SMS_LINKED_CONNECTIONS_OPTIONS,
  SMS_SCHEDULE_OPTIONS,
  SESSION_EXPIRE_OPTIONS,
  FILTER_POSITION_OPTIONS,
  ROW_ACTIONS_OPTIONS,
  DEFAULT_NOTIFICATION_BELL_LIMIT,
  NOTIFICATION_BELL_LIMIT_OPTIONS,
  toNotificationBellLimit,
} from "@/components/settings/registry/options";
import {
  DEFAULT_FILTER_POSITION,
  FILTER_PAGE_IDS,
  ROW_ACTION_PAGES,
  ROW_ACTION_PAGE_IDS,
  filterPositionKey,
  rowActionsKey,
  toFilterPosition,
  type FilterPositionSettingKey,
  type RowActionsSettingKey,
} from "@/components/data-table/toolbar/list-pages";
import { toRowActionsStyle } from "@/components/data-table/row-actions/row-actions-style";
import { TOP_BAR_ICONS, type TopBarSettingKey } from "@/components/top-bar/top-bar-icons";

/** One "show on dashboard" switch per dashboard card. On until turned off; hidden without the card's permission. */
const dashboardSettings = Object.fromEntries(
  DASHBOARD_VISIBILITY_ITEMS.map((item) => [
    item.settingKey,
    toggle({ default: true, permission: item.permission, read: isDashboardItemVisible }),
  ]),
) as Record<DashboardVisibilitySettingKey, ToggleSetting>;

/** One "show in the top bar" switch per header icon (General settings → Top bar). */
const topBarSettings = Object.fromEntries(
  Object.values(TOP_BAR_ICONS).map((icon) => [icon.settingKey, toggle({ default: icon.default })]),
) as Record<TopBarSettingKey, ToggleSetting>;

/** One "filter position" per list page with a filter (inline in the toolbar, or a panel below it). */
const filterPositionSettings = Object.fromEntries(
  FILTER_PAGE_IDS.map((page) => [
    filterPositionKey(page),
    select({
      options: FILTER_POSITION_OPTIONS,
      default: DEFAULT_FILTER_POSITION,
      strict: true,
      read: toFilterPosition,
      label: "settings.fields.filter_position.label",
    }),
  ]),
) as Record<FilterPositionSettingKey, SelectSetting>;

/** One "row actions" style per list page with row actions; the default is the page's look before the setting. */
const rowActionsSettings = Object.fromEntries(
  ROW_ACTION_PAGE_IDS.map((page) => {
    const fallback = ROW_ACTION_PAGES[page] ?? "dropdown";
    return [
      rowActionsKey(page),
      select({
        options: ROW_ACTIONS_OPTIONS,
        default: fallback,
        strict: true,
        read: (raw) => toRowActionsStyle(raw, fallback),
        label: "settings.fields.row_actions.label",
        description: "settings.fields.row_actions.description",
      }),
    ];
  }),
) as Record<RowActionsSettingKey, SelectSetting>;

export const SETTINGS = {
  // ── General: ID prefixes ───────────────────────────────────────────
  invoice_prefix: text(),
  pid_prefix: text(),
  expense_id_prefix: text({ default: "EXP" }),
  tns_id_prefix: text({ default: "TNS" }),
  product_code_prefix: text({ default: "PRO" }),
  ticket_code_prefix: text({ default: "TKT" }),

  // ── General: books ─────────────────────────────────────────────────
  // A date (YYYY-MM-DD). Payments, fund transactions, expenses and salaries dated
  // on or before it can no longer change, so a closed month's statement stays fixed.
  books_closed_until: date({
    pastOnly: true,
    description: "settings.fields.books_closed_until.description",
    info: ["what", "why", "effect", "note"].map((part) => ({
      title: `settings.fields.books_closed_until.info.${part}.title`,
      text: `settings.fields.books_closed_until.info.${part}.text`,
    })),
  }),

  // ── General: security ──────────────────────────────────────────────
  // On: staff are logged out once every tab of the app has been closed
  // (components/login/browser-close-logout.tsx). The client portal is not affected.
  logout_on_browser_close: toggle({ description: "settings.fields.logout_on_browser_close.description" }),
  // Staff who have not used the web app for this long are logged out (components/login/idle-logout.tsx,
  // and the API refuses the session). Not set: no idle limit. Works on its own and together with the switch above.
  session_expire_minutes: select({
    options: SESSION_EXPIRE_OPTIONS,
    default: 0,
    strict: true,
    description: "settings.fields.session_expire_minutes.description",
  }),
  // Off by default: customers pay every unpaid bill the pay page lists (the API enforces it).
  pay_page_choose_bills: toggle({ description: "settings.fields.pay_page_choose_bills.description" }),

  // ── General: clients ───────────────────────────────────────────────
  payment_deadline: select({ options: PAYMENT_DEADLINE_OPTIONS, default: PAYMENT_DEADLINE_RANGE.fallback, strict: true }),
  auto_inactive_client_invoice_due: toggle(),
  // Clients whose termination date has come are made inactive at the auto inactive time.
  // The company's switch covers its own clients; each reseller's switch is set by the
  // company from the reseller list (reseller settings dialog), never by the reseller.
  auto_inactive_client_termination_date: toggle({ companyOnly: true }),
  // The hour is the company's too: a reseller's is set with its switch in the reseller settings dialog.
  auto_inactive_client_time: select({
    companyOnly: true,
    options: CLIENT_AUTO_INACTIVE_TIME_OPTIONS,
    default: CLIENT_AUTO_INACTIVE_TIME_RANGE.fallback,
    strict: true,
    visibleWhen: { key: ["auto_inactive_client_invoice_due", "auto_inactive_client_termination_date"], equals: true },
  }),
  // Off by default. On: an inactive client that pays its overdue internet bills (cash, wallet or
  // online) is switched back on by the API. The company's switch, for the clients it serves itself:
  // a reseller's client is activated by a recharge.
  auto_active_client_after_payment: toggle({
    companyOnly: true,
    description: "settings.fields.auto_active_client_after_payment.description",
  }),
  client_edit_open_on_new_tab: toggle(),
  create_invoice_billing_type_auto: toggle(),
  // Off by default. On: a client whose router is linked (TR-069) changes its own Wi-Fi name and
  // password and reboots the router from the client portal. Each company and reseller has its own.
  // Shown only to staff who hold the Client routers feature.
  client_router_portal: toggle({
    permission: "client-routers.view",
    description: "settings.fields.client_router_portal.description",
  }),
  // A reseller's own switch, on its "My settings" page. Off: "Client Recharge" charges the reseller wallet and moves the
  // client's end date. On: the client also gets a paid bill at the reseller's package price.
  reseller_recharge_creates_invoice: toggle({
    resellerOnly: true,
    info: ["off", "on", "price"].map((part) => ({
      title: `settings.fields.reseller_recharge_creates_invoice.info.${part}.title`,
      text: `settings.fields.reseller_recharge_creates_invoice.info.${part}.text`,
    })),
  }),
  // The SID the next new client gets (shown on the client add page). The API moves it
  // forward after each new client. Empty = off: the add page shows no SID.
  // The company and each reseller have their own; a reseller's staff set the reseller's.
  client_next_id: number({
    min: 1,
    max: 4294967295,
    info: ["what", "off"].map((part) => ({
      title: `settings.fields.client_next_id.info.${part}.title`,
      text: `settings.fields.client_next_id.info.${part}.text`,
    })),
  }),

  // Letters in front of a client's SID ("ISP" + 500). Empty = the bare number. Saving asks whether
  // existing clients change too (ui/sid-prefix-confirm.tsx). Set by the same people as client_next_id.
  client_sid_prefix: text({
    pattern: /^[A-Za-z0-9_-]{1,10}$/,
    info: ["what", "apply"].map((part) => ({
      title: `settings.fields.client_sid_prefix.info.${part}.title`,
      text: `settings.fields.client_sid_prefix.info.${part}.text`,
    })),
  }),

  // ── SMS: message text ──────────────────────────────────────────────
  // A longer client name is cut at this many characters and ends in "...".
  // Empty (the default) = the full name.
  sms_client_name_length: number({
    ...SMS_CLIENT_NAME_LENGTH,
    info: ["what", "empty", "example"].map((part) => ({
      title: `settings.fields.sms_client_name_length.info.${part}.title`,
      text: `settings.fields.sms_client_name_length.info.${part}.text`,
    })),
  }),

  // One customer with several linked connections on one phone number: which bill SMS they
  // get as one message. Nothing saved = every connection its own SMS.
  sms_linked_connections: select({
    options: SMS_LINKED_CONNECTIONS_OPTIONS,
    default: "separate",
    strict: true,
    info: ["what", "choices", "text"].map((part) => ({
      title: `settings.fields.sms_linked_connections.info.${part}.title`,
      text: `settings.fields.sms_linked_connections.info.${part}.text`,
    })),
  }),

  // ── SMS: client events ─────────────────────────────────────────────
  sms_after_client_create: toggle(),
  sms_after_client_activated: toggle(),
  sms_after_client_deactivated: toggle(),
  sms_after_payment_received: toggle(),

  // ── SMS: invoices ──────────────────────────────────────────────────
  sms_after_manual_invoice_generate: toggle(),
  sms_after_auto_invoice_generate_client: toggle(),
  sms_after_auto_invoice_paid_from_wallet: toggle(),
  sms_auto_invoice_schedule: select({ options: SMS_SCHEDULE_OPTIONS }),

  // ── SMS: due reminders ─────────────────────────────────────────────
  sms_auto_invoice_due_reminder: toggle(),
  invoice_due_reminder_channel: select({
    options: REMINDER_CHANNEL_OPTIONS,
    // "voice" may still be stored by older companies; anything else is SMS.
    read: (raw) => (raw === "voice" ? "voice" : "sms"),
  }),
  invoice_due_reminder_voice_campaign_name: text(),
  voice_call_invoice_reminder: toggle(),
  sms_invoice_reminder_before_day: select({ options: REMINDER_DAY_OPTIONS }),

  // ── Map ────────────────────────────────────────────────────────────
  gmap_api: text(),
  lat: number(),
  lon: number(),

  // ── Device monitoring ──────────────────────────────────────────────
  // Monitoring and OLT polling are the company's: a reseller never manages them.
  device_monitor_interval: select({ companyOnly: true, options: MONITOR_INTERVAL_OPTIONS, default: 0 }),
  device_monitor_fail_threshold: select({ companyOnly: true, options: MONITOR_FAIL_THRESHOLD_OPTIONS, default: 2 }),

  // ── OLT polling ────────────────────────────────────────────────────
  olt_poll_interval: select({ companyOnly: true, options: OLT_POLL_INTERVAL_OPTIONS, default: 0 }),
  onu_rx_power_low_dbm: number({ ...ONU_RX_LOW_DBM_RANGE, companyOnly: true }),
  // How /olts opens for every staff member; the page's own button switches for that visit only.
  olt_default_view: select({ companyOnly: true, options: OLT_DEFAULT_VIEW_OPTIONS, default: "list", strict: true }),

  // ── Telegram ───────────────────────────────────────────────────────
  // Each owner's own bot: the company's sends the company's channels, a reseller's its own channels.
  // A reseller never uses the company's bot, and the company never sets a reseller's (API: OWN_KEYS).
  telegram_bot_token: text(),

  // ── Notifications page ⚙: how many notifications the header bell lists ──
  notification_bell_limit: select({
    options: NOTIFICATION_BELL_LIMIT_OPTIONS,
    default: DEFAULT_NOTIFICATION_BELL_LIMIT,
    strict: true,
    read: toNotificationBellLimit,
  }),

  // ── General: top bar ───────────────────────────────────────────────
  ...topBarSettings,

  // ── Dashboard cards ────────────────────────────────────────────────
  ...dashboardSettings,

  // ── List pages: where the desktop filter opens ─────────────────────
  ...filterPositionSettings,
  ...rowActionsSettings,
} satisfies Record<string, SettingDefinition>;

export type SettingKey = keyof typeof SETTINGS;

export const SETTING_KEYS = Object.keys(SETTINGS) as SettingKey[];

/** The definition of one setting. */
export function fieldOf(key: SettingKey): SettingDefinition {
  return SETTINGS[key];
}

/** Translation key of a setting's label. */
export function settingLabelKey(key: SettingKey): string {
  return SETTINGS[key].label ?? `settings.fields.${key}.label`;
}

export function isSettingKey(key: string): key is SettingKey {
  return Object.prototype.hasOwnProperty.call(SETTINGS, key);
}
