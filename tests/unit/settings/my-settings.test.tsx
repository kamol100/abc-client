import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildMenuConfig, selectMenuItems } from "@/hooks/use-menu-items";
import { MY_SETTINGS_PAGE, SETTINGS_PAGES } from "@/components/settings/registry/permissions";
import { SettingsPanel } from "@/components/settings/ui/settings-panel";

const state = vi.hoisted(() => ({
    reseller: true,
    allowed: new Set<string>(),
    saved: [] as { url: string; payload: unknown }[],
}));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));

vi.mock("react-toastify", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("@/context/app-provider", () => ({
    useProfile: () => ({ profile: state.reseller ? { reseller: { uuid: "r-1" } } : {} }),
    useSettings: () => ({ settings: {}, updateSettings: vi.fn() }),
    usePermissions: () => ({ hasPermission: (permission: string) => state.allowed.has(permission) }),
}));

vi.mock("@/hooks/use-api-mutation", () => ({
    default: ({ url }: { url: string }) => ({
        mutateAsync: (payload: unknown) => {
            state.saved.push({ url, payload });
            return Promise.resolve({});
        },
        isPending: false,
    }),
}));

vi.mock("@/components/sms-sent/sms-gateway", () => ({
    useSmsGatewayStatus: () => ({ isLoading: false, status: "active" }),
}));

const settingsMenuUrls = (isReseller: boolean, permissions: string[] | true): string[] => {
    const allowed = permissions === true ? null : new Set(permissions);
    const items = selectMenuItems(buildMenuConfig((key) => key), {
        hasPermission: (permission) => allowed === null || allowed.has(permission),
        isReseller,
    });
    return items.find((item) => item.id === 31)?.items?.map((sub) => sub.url) ?? [];
};

describe("reseller my settings page", () => {
    beforeEach(() => {
        state.reseller = true;
        state.allowed = new Set([MY_SETTINGS_PAGE.permission]);
        state.saved = [];
    });

    // শুধু My settings-এর পারমিশন থাকা রিসেলার স্টাফ মেনুতে "My settings" দেখে কি না দেখি।
    it("My settings: show the menu link to a reseller staff who holds only its permission", () => {
        expect(settingsMenuUrls(true, [MY_SETTINGS_PAGE.permission])).toEqual(["/settings/my-settings"]);
    });

    // পারমিশন (add-on) না থাকলে রিসেলার স্টাফ মেনুতে "My settings" দেখে না—এটা দেখি।
    it("My settings: hide the menu link from a reseller staff without its permission", () => {
        expect(settingsMenuUrls(true, [])).toEqual([]);
    });

    // কোম্পানির স্টাফ সব পারমিশন থাকলেও "My settings" দেখে না—এটা দেখি।
    it("My settings: hide the menu link from company staff, even with every permission", () => {
        expect(settingsMenuUrls(false, [])).toEqual([]);
        expect(settingsMenuUrls(false, true)).toEqual(SETTINGS_PAGES.map((page) => page.url));
    });

    // রিসেলারের সব পারমিশন থাকলে লিংকটি সেটিংস মেনুর শেষে থাকে কি না দেখি।
    it("My settings: put the link last in the settings menu of a reseller", () => {
        expect(settingsMenuUrls(true, true)).toEqual([...SETTINGS_PAGES.map((page) => page.url), "/settings/my-settings"]);
    });

    // শুধু My settings-এর পারমিশন থাকা রিসেলার স্টাফ পেজে "রিচার্জে ইনভয়েস তৈরি" সুইচ দেখে কি না দেখি।
    it("My settings: show the recharge invoice switch to a reseller staff who holds only its permission", () => {
        render(<SettingsPanel section="my_settings" />);

        expect(screen.getByText("settings.sections.my_settings.title")).toBeInTheDocument();
        expect(screen.getByText("settings.fields.reseller_recharge_creates_invoice.label")).toBeInTheDocument();
        expect(screen.getByRole("switch")).not.toBeChecked();
    });

    // পারমিশন ছাড়া রিসেলার স্টাফ পেজটি ঠিকানা দিয়ে খুললে "অনুমতি নেই" দেখে, সুইচ দেখে না—এটা দেখি।
    it("My settings: show the no-permission notice to a reseller staff without its permission who opens the page by its address", () => {
        state.allowed = new Set(["company-settings.access", "company-settings.edit"]);
        render(<SettingsPanel section="my_settings" />);

        expect(screen.getByText("settings.common.no_permission")).toBeInTheDocument();
        expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    });

    // কোম্পানির স্টাফ পেজটি ঠিকানা দিয়ে খুললে "অনুমতি নেই" দেখে কি না দেখি।
    it("My settings: show the no-permission notice to company staff who open the page by its address", () => {
        state.reseller = false;
        state.allowed = new Set(["company-settings.access", "company-settings.edit", "company-settings.general"]);
        render(<SettingsPanel section="my_settings" />);

        expect(screen.getByText("settings.common.no_permission")).toBeInTheDocument();
        expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    });

    // সুইচ চালু করলে রিসেলারের নিজস্ব API-তে সেভ হয়, কোম্পানি সেটিংস API-তে নয়—এটা দেখি।
    it("My settings: save the switch through the reseller's own settings API", async () => {
        render(<SettingsPanel section="my_settings" />);

        await userEvent.click(screen.getByRole("switch"));

        await waitFor(() => expect(state.saved).toHaveLength(1));
        expect(state.saved[0]).toEqual({
            url: "/reseller/my-settings",
            payload: { settings: { reseller_recharge_creates_invoice: 1 } },
        });
    });
});
