import { useSettings } from "@/context/app-provider";
import { readSetting } from "@/components/settings/core/values";
import { TOP_BAR_ICONS, type TopBarIcon } from "@/components/top-bar/top-bar-icons";

/** Whether the header shows this icon, by the owner's saved switch or its default. */
export function useTopBarIcon(icon: TopBarIcon): boolean {
  const { settings } = useSettings();
  const { settingKey } = TOP_BAR_ICONS[icon];
  return readSetting(settingKey, settings[settingKey]) === true;
}
