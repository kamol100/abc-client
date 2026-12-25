import LoginSupportSettings from "@/components/login-support/login-support-settings";
import { t } from "@/lib/i18n/server";
import { Metadata } from "next";

export default function LoginSupportSettingsPage() {
    return <LoginSupportSettings />;
}

export const metadata: Metadata = {
    title: t("login_support.settings.title"),
    description: t("login_support.settings.intro"),
};
