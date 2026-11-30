/**
 * Which settings a user sees: those they have permission for (a reseller's
 * staff also need the setting's `resellerPermission` and never see a
 * `companyOnly` setting; company staff never see a `resellerOnly` one), and,
 * for a setting with `visibleWhen`, only while
 * one of the other settings, itself visible, has that value.
 */

import type { SettingValue } from "@/components/settings/registry/define";
import { fieldOf, isSettingKey, type SettingKey } from "@/components/settings/registry/fields";

type VisibilityContext = {
  hasPermission: (permission: string) => boolean;
  valueOf: (key: SettingKey) => SettingValue;
  /** The signed-in user is a reseller's staff. */
  isReseller?: boolean;
};

export function isSettingVisible(key: SettingKey, context: VisibilityContext): boolean {
  const { hasPermission, valueOf, isReseller = false } = context;
  const field = fieldOf(key);
  if (field.permission && !hasPermission(field.permission)) return false;
  if (isReseller && field.companyOnly) return false;
  if (!isReseller && field.resellerOnly) return false;
  if (isReseller && field.resellerPermission && !hasPermission(field.resellerPermission)) return false;
  const rule = field.visibleWhen;
  if (!rule) return true;
  const controllers = (Array.isArray(rule.key) ? rule.key : [rule.key]).filter(isSettingKey);
  if (controllers.length === 0) return true;
  return controllers.some((other) => isSettingVisible(other, context) && valueOf(other) === rule.equals);
}

export function visibleSettingKeys(keys: SettingKey[], context: VisibilityContext): SettingKey[] {
  return keys.filter((key) => isSettingVisible(key, context));
}
