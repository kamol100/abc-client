/**
 * The header icons a company or a reseller may hide (General settings → Top bar).
 *
 * Each icon has one switch, saved on the signed-in account's owner (the company, or
 * the reseller for its staff). Only the notice icon starts hidden. The same keys are
 * listed in isp-backend SettingPermissions::TOP_BAR_KEYS.
 */

export const TOP_BAR_ICONS = {
  support: { settingKey: "top_bar_show_support", default: true },
  notifications: { settingKey: "top_bar_show_notifications", default: true },
  systemHealth: { settingKey: "top_bar_show_system_health", default: true },
  notices: { settingKey: "top_bar_show_notices", default: false },
} as const;

export type TopBarIcon = keyof typeof TOP_BAR_ICONS;
export type TopBarSettingKey = (typeof TOP_BAR_ICONS)[TopBarIcon]["settingKey"];

export const TOP_BAR_SETTING_KEYS = Object.values(TOP_BAR_ICONS).map((icon) => icon.settingKey) as TopBarSettingKey[];
