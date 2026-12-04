import { render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ClientViewSettingFields from "@/components/clients/workspace/client-view-setting-fields";
import { useClientViewMode } from "@/components/clients/view-mode/use-client-view-mode";

const app = vi.hoisted(() => ({
    company: {} as Record<string, unknown>,
    own: null as string | null,
    saves: [] as unknown[],
}));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@/context/app-provider", async (original) => ({
    ...(await original<typeof import("@/context/app-provider")>()),
    useSettings: () => ({ settings: app.company }),
    useSafeProfile: () => ({ profile: { id: "staff-1", staff: { id: 7 } } }),
    useClientViewSettingsContext: () => ({
        clientView: { list_layout: "page", button_style: "icons", open_mode: app.own, pinned_clients: [] },
        setClientView: vi.fn(),
    }),
}));

vi.mock("@tanstack/react-query", async (original) => ({
    ...(await original<typeof import("@tanstack/react-query")>()),
    useQueryClient: () => ({ setQueryData: vi.fn() }),
}));

vi.mock("@/hooks/use-api-mutation", () => ({
    default: () => ({
        isPending: false,
        mutateAsync: async (payload: unknown) => {
            app.saves.push(payload);
            return null;
        },
    }),
}));

describe("Client view open mode as a staff setting", () => {
    beforeEach(() => {
        app.company = {};
        app.own = null;
        app.saves = [];
    });

    // স্টাফ নিজে কিছু না বাছলে কোম্পানির সেটিং অনুযায়ী ক্লায়েন্ট ভিউ খোলে, আর স্টাফের নিজের পছন্দ থাকলে সেটিই আগে মানা হয় কি না যাচাই করি।
    it("Client view open mode: the staff member's own choice wins, and without one the company setting decides", () => {
        app.company = { client_view_open_mode: "modal" };
        expect(renderHook(() => useClientViewMode()).result.current).toBe("modal");

        app.own = "drawer";
        expect(renderHook(() => useClientViewMode()).result.current).toBe("drawer");

        app.company = {};
        app.own = null;
        expect(renderHook(() => useClientViewMode()).result.current).toBe("page");
    });

    // স্টাফ প্রোফাইলে "ক্লায়েন্ট ভিউ খুলবে" এখনকার মোড দেখায় এবং অন্যটি বাছলে সেটি স্টাফ অ্যাকাউন্টে সেভ হয় কি না যাচাই করি।
    it("Staff profile: Open client view in shows the mode in use and saves a new pick on the staff account", async () => {
        const user = userEvent.setup();
        app.company = { client_view_open_mode: "modal" };
        render(<ClientViewSettingFields />);

        expect(screen.getByText("client.workspace.settings.open_mode")).toBeInTheDocument();
        expect(document.getElementById("client-view-open_mode-modal")).toHaveAttribute("data-state", "checked");

        await user.click(document.getElementById("client-view-open_mode-new_tab") as HTMLElement);

        expect(app.saves).toEqual([{ client_view: { open_mode: "new_tab" } }]);
    });
});
