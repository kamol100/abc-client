import { Metadata } from "next";
import { SettingsPanel } from "@/components/settings/ui/settings-panel";
import { t } from "@/lib/i18n/server";

export const metadata: Metadata = {
    title: t("menu.settings.my_settings.title"),
};

export default function MySettingsPage() {
    return <SettingsPanel section="my_settings" />;
}
