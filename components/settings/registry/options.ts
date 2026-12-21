/** Option lists used by dropdown settings. Labels are translation keys or plain numbers. */

import type { SettingOption } from "@/components/settings/registry/define";
import { FILTER_POSITIONS } from "@/components/data-table/toolbar/list-pages";
import { ROW_ACTIONS_STYLES } from "@/components/data-table/row-actions/row-actions-style";

const pad = (n: number) => String(n).padStart(2, "0");

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Day of the month used as the default client payment deadline. */
export const PAYMENT_DEADLINE_RANGE = { min: 1, max: 30, fallback: 11 } as const;
/** Hour of day (00–23) for the client auto inactive setting. */
export const CLIENT_AUTO_INACTIVE_TIME_RANGE = { min: 0, max: 23, fallback: 12 } as const;
/** The API accepts −40 … −10 dBm (default −27). */
export const ONU_RX_LOW_DBM_RANGE = { min: -40, max: -10 } as const;

/** 01 … 30 */
export const PAYMENT_DEADLINE_OPTIONS: SettingOption[] = range(PAYMENT_DEADLINE_RANGE.min, PAYMENT_DEADLINE_RANGE.max)
  .map((day) => ({ value: day, label: pad(day) }));

/** 00 … 23 */
export const CLIENT_AUTO_INACTIVE_TIME_OPTIONS: SettingOption[] = range(
  CLIENT_AUTO_INACTIVE_TIME_RANGE.min,
  CLIENT_AUTO_INACTIVE_TIME_RANGE.max,
).map((hour) => ({ value: hour, label: pad(hour) }));

/** Characters of a client's name an SMS shows. Same range as the API (SmsClientName). */
export const SMS_CLIENT_NAME_LENGTH = { min: 1, max: 100 } as const;

/** 07:00 … 20:00, when the auto invoice SMS goes out. */
export const SMS_SCHEDULE_OPTIONS: SettingOption[] = range(7, 20)
  .map((hour) => ({ value: hour, label: `settings.options.schedule_${pad(hour)}` }));

/** Only SMS today; voice reminders use their own switch. */
export const REMINDER_CHANNEL_OPTIONS: SettingOption[] = [
  { value: "sms", label: "settings.options.reminder_channel_sms" },
];

/**
 * Which bill SMS the linked connections of one customer (same phone number) get as one message.
 * Same values as the API's CombinedSms::MODES.
 */
export const SMS_LINKED_CONNECTIONS_OPTIONS: SettingOption[] = [
  { value: "separate", label: "settings.options.sms_linked_separate" },
  { value: "bills", label: "settings.options.sms_linked_bills" },
  { value: "all", label: "settings.options.sms_linked_all" },
];

/** 1 … 15 days before the payment deadline. */
export const REMINDER_DAY_OPTIONS: SettingOption[] = range(1, 15)
  .map((day) => ({ value: day, label: `settings.options.reminder_day_${day}` }));

/** Minutes between OLT polls (PON ports and ONUs); 0 = off. Same values as the API's monitoring.olt.poll_intervals. */
export const OLT_POLL_INTERVAL_OPTIONS: SettingOption[] = [0, 5, 15, 30]
  .map((minutes) => ({ value: minutes, label: `settings.options.olt_poll_interval_${minutes}` }));

/** How the OLT list opens: table or cards. Same values as the API's olt_default_view rule. */
export const OLT_DEFAULT_VIEW_OPTIONS: SettingOption[] = [
  { value: "list", label: "settings.options.olt_default_view_list" },
  { value: "grid", label: "settings.options.olt_default_view_grid" },
];

/** Minutes between automatic device checks; 0 = off. */
export const MONITOR_INTERVAL_OPTIONS: SettingOption[] = [0, 1, 2, 5, 10, 15, 30, 60]
  .map((minutes) => ({ value: minutes, label: `settings.options.monitor_interval_${minutes === 0 ? "off" : minutes}` }));

/**
 * Minutes staff may leave the web app unused before they are logged out; 0 = not set (no limit).
 * Same values as the API (SessionExpiry::OPTIONS).
 */
export const SESSION_EXPIRE_OPTIONS: SettingOption[] = [0, 5, 10, 15, 30, 60, 300, 1440, 10080]
  .map((minutes) => ({ value: minutes, label: `settings.options.session_expire_${minutes === 0 ? "not_set" : minutes}` }));

/** Failed checks in a row before a device is marked down. */
export const MONITOR_FAIL_THRESHOLD_OPTIONS: SettingOption[] = range(1, 10)
  .map((count) => ({ value: count, label: `settings.options.monitor_fail_threshold_${count}` }));

/** How many of the newest notifications the header bell lists. Same values as the API (NotificationController). */
export const NOTIFICATION_BELL_LIMITS = [10, 20, 30, 50, 100] as const;

export const DEFAULT_NOTIFICATION_BELL_LIMIT = 20;

export const NOTIFICATION_BELL_LIMIT_OPTIONS: SettingOption[] = NOTIFICATION_BELL_LIMITS
  .map((count) => ({ value: count, label: String(count) }));

/** A stored value → a bell limit. Anything not in the list is the default. */
export function toNotificationBellLimit(raw: unknown): number {
  const value = Number(raw);
  return (NOTIFICATION_BELL_LIMITS as readonly number[]).includes(value) ? value : DEFAULT_NOTIFICATION_BELL_LIMIT;
}

/** Where a list page's desktop filter opens. */
export const FILTER_POSITION_OPTIONS: SettingOption[] = FILTER_POSITIONS.map((position) => ({
  value: position,
  label: `settings.options.filter_position_${position}`,
}));

/** How a list page shows each row's actions. */
export const ROW_ACTIONS_OPTIONS: SettingOption[] = ROW_ACTIONS_STYLES.map((style) => ({
  value: style,
  label: `settings.options.row_actions_${style}`,
}));
