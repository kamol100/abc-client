import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TopNavbar } from "@/app/(dashboard)/top-navbar";
import { SettingsPanel } from "@/components/settings/ui/settings-panel";

const state = vi.hoisted(() => ({
    settings: {} as Record<string, unknown>,
}));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));

vi.mock("react-toastify", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("@/context/app-provider", () => ({
    useProfile: () => ({ profile: {} }),
    useSettings: () => ({ settings: state.settings, updateSettings: vi.fn() }),
    usePermissions: () => ({ hasPermission: () => true }),
}));

vi.mock("@/hooks/use-api-mutation", () => ({
    default: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock("@/components/sms-sent/sms-gateway", () => ({
    useSmsGatewayStatus: () => ({ isLoading: false, status: "active" }),
}));

// The top bar's own buttons: each one only marks that it is on screen.
vi.mock("@/app/(dashboard)/dashboard-breadcrumb", () => ({ DashboardBreadcrumb: () => null }));
vi.mock("@/components/language-switcher", () => ({ LanguageSwitcher: () => null }));
vi.mock("@/components/theme-customizer", () => ({ default: () => null }));
vi.mock("@/components/profiles/profile", () => ({ Profile: () => null }));
vi.mock("@/components/wallets/my-wallet", () => ({ WalletBalanceButton: () => null }));
vi.mock("@/components/ui/sidebar", () => ({ SidebarTrigger: () => null }));
vi.mock("@/components/system-health/system-health-badge", () => ({ SystemHealthBadge: () => <span data-testid="icon-system-health" /> }));
vi.mock("@/components/notices/notice-header-button", () => ({ NoticeHeaderButton: () => <span data-testid="icon-notices" /> }));
vi.mock("@/components/notifications/notification-bell", () => ({ NotificationBell: () => <span data-testid="icon-notifications" /> }));
vi.mock("@/components/platform-support/support-launcher", () => ({ SupportLauncher: () => <span data-testid="icon-support" /> }));

const shown = (id: string) => screen.queryByTestId(`icon-${id}`) !== null;

describe("top bar icons setting", () => {
    beforeEach(() => {
        state.settings = {};
    });

    // কিছু সেভ না থাকলে সাপোর্ট, নোটিফিকেশন ও সিস্টেম হেলথ আইকন দেখায় এবং শুধু নোটিশ আইকন লুকানো থাকে কি না যাচাই করি।
    it("Top bar with nothing saved: show support, notifications and system health, and hide the notice icon", () => {
        render(<TopNavbar />);

        expect(shown("support")).toBe(true);
        expect(shown("notifications")).toBe(true);
        expect(shown("system-health")).toBe(true);
        expect(shown("notices")).toBe(false);
    });

    // সেভ করা সুইচ অনুযায়ী আইকন লুকায় বা দেখায় (API-র "0"/"1" মান সহ) কি না যাচাই করি।
    it("Top bar with saved switches: hide the icons turned off and show the notice icon when turned on", () => {
        state.settings = {
            top_bar_show_support: "0",
            top_bar_show_notifications: 0,
            top_bar_show_system_health: "0",
            top_bar_show_notices: "1",
        };
        render(<TopNavbar />);

        expect(shown("support")).toBe(false);
        expect(shown("notifications")).toBe(false);
        expect(shown("system-health")).toBe(false);
        expect(shown("notices")).toBe(true);
    });

    // General settings পেজে Top bar অংশে চারটি আইকনের সুইচ আছে কি না যাচাই করি।
    it("General settings page: list a Top bar block with one switch per header icon", () => {
        render(<SettingsPanel section="general" />);

        expect(screen.getByText("settings.groups.top_bar")).toBeTruthy();
        for (const key of ["support", "notifications", "system_health", "notices"]) {
            expect(document.querySelector(`[data-setting="top_bar_show_${key}"]`)).not.toBeNull();
        }
    });
});
