import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ClientTable from "@/components/clients/client-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";

const queryCalls = vi.hoisted(() => [] as Array<{ url: string; queryKey: unknown[]; params?: Record<string, string>; enabled?: boolean }>);
const clientAccess = vi.hoisted(() => ({ list: true, create: true }));
const routerReplace = vi.hoisted(() => vi.fn());
const searchParamsState = vi.hoisted(() => ({ value: "" }));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string) => key,
    }),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ replace: routerReplace }),
    useSearchParams: () => new URLSearchParams(searchParamsState.value),
}));

vi.mock("@/components/ui/sidebar", () => ({
    useSidebar: () => ({ isMobile: false }),
}));

vi.mock("@/components/clients/client-column", () => ({
    useClientColumns: () => [],
}));

vi.mock("next/dynamic", () => ({
    default: () => () => null,
}));

vi.mock("@/components/clients/client-online-status-cell", () => ({
    ClientOnlineStatusProvider: ({ children }: { children: unknown }) => children,
}));

vi.mock("@/context/app-provider", () => ({
    // Company staff: the reseller's bulk recharge icon stays hidden.
    useProfile: () => ({ profile: {} }),
    useSettings: () => ({ settings: {} }),
    usePermissions: () => ({
        hasPermission: (name: string) =>
            (name === "clients.access" && clientAccess.list) || (name === "clients.create" && clientAccess.create),
    }),
}));

vi.mock("@/hooks/use-api-query", () => ({
    default: (options: { url: string; queryKey: unknown[]; params?: Record<string, string>; enabled?: boolean }) => {
        queryCalls.push({ url: options.url, queryKey: options.queryKey, params: options.params, enabled: options.enabled });
        return {
            data: { data: { data: [], pagination: { total: 3 } } },
            isLoading: false,
            isFetching: false,
            setCurrentPage: vi.fn(),
        };
    },
}));

// The company has several networks, so the network filter is shown.
vi.mock("@/components/clients/use-has-many-networks", () => ({
    useHasManyNetworks: () => true,
}));

vi.mock("@/components/settings/ui/settings-button", () => ({
    SettingsButton: () => null,
}));

vi.mock("@/components/data-table/data-table", () => ({
    DataTable: ({ toolbar }: { toolbar?: boolean | DataTableToolbarConfig }) => {
        const config = typeof toolbar === "object" ? toolbar : {};
        const filter = config.features?.filter;
        return (
            <div>
                <span>{config.title}</span>
                <span>{config.features?.add ? "has-create" : "report-only"}</span>
                <span>{filter?.filter?.map((field) => field.name).join(",")}</span>
                <span>{filter?.simpleSearch ? "simple-search-on" : "simple-search-off"}</span>
            </div>
        );
    },
}));

describe("ClientTable reseller report", () => {
    afterEach(() => {
        searchParamsState.value = "";
        clientAccess.list = true;
        clientAccess.create = true;
        window.history.replaceState(null, "", "/");
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «loads reseller clients with the reseller filter and no create action»।
    it("Reseller client table: loads reseller clients with the reseller filter and no create action", () => {
        searchParamsState.value = "";
        queryCalls.length = 0;

        render(<ClientTable variant="reseller-clients" />);

        expect(queryCalls[0]).toMatchObject({
            url: "resellers/clients",
            queryKey: ["reseller-clients"],
        });
        expect(screen.getByText("menu.reports.reseller_clients.title (3)")).toBeInTheDocument();
        expect(screen.getByText("report-only")).toBeInTheDocument();
        expect(screen.getByText("any,network_id,package_id,zone_id,quick_filter,status,reseller_id")).toBeInTheDocument();
        expect(screen.getByText("simple-search-off")).toBeInTheDocument();
        expect(queryCalls[0]?.params).toBeUndefined();
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «sends this month from the browser url when the page prop is missing»।
    it("Reseller client table: sends this month from the browser url when the page prop is missing", () => {
        searchParamsState.value = "";
        window.history.replaceState(null, "", "/reports/reseller-clients?created_at=this_month");
        queryCalls.length = 0;

        render(<ClientTable variant="reseller-clients" />);

        expect(queryCalls.at(-1)).toMatchObject({
            url: "resellers/clients",
            params: { created_at: "this_month" },
        });
        expect(screen.getByText("client.new_this_month.notice")).toBeInTheDocument();
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «requests this month's reseller clients and clears the filter»।
    it("Reseller client table: requests this month's reseller clients and clears the filter", async () => {
        searchParamsState.value = "created_at=this_month";
        window.history.replaceState(null, "", "/reports/reseller-clients?created_at=this_month");
        queryCalls.length = 0;
        routerReplace.mockClear();

        const user = userEvent.setup();

        render(<ClientTable variant="reseller-clients" createdAt="this_month" />);

        expect(queryCalls[0]).toMatchObject({
            url: "resellers/clients",
            params: { created_at: "this_month" },
        });
        expect(screen.getByText("client.new_this_month.notice")).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "client.new_this_month.show_all" }));
        expect(routerReplace).toHaveBeenCalledWith("/reports/reseller-clients");
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «passes simple search only for the default client list»।
    it("Reseller client table: passes simple search only for the default client list", () => {
        searchParamsState.value = "";

        const { unmount } = render(<ClientTable />);
        expect(screen.getByText("simple-search-on")).toBeInTheDocument();
        unmount();

        render(<ClientTable variant="reseller-clients" />);
        expect(screen.getByText("simple-search-off")).toBeInTheDocument();
        expect(screen.queryByText("simple-search-on")).not.toBeInTheDocument();
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps the company client list on the default table»।
    it("Reseller client table: keeps the company client list on the default table", () => {
        searchParamsState.value = "";
        queryCalls.length = 0;

        render(<ClientTable />);

        expect(queryCalls[0]).toMatchObject({
            url: "clients",
            queryKey: ["clients"],
        });
        expect(screen.getByText("client.title_plural (3)")).toBeInTheDocument();
        expect(screen.getByText("has-create")).toBeInTheDocument();
        expect(screen.getByText("any,network_id,package_id,zone_id,quick_filter,status")).toBeInTheDocument();
        expect(screen.getByText("simple-search-on")).toBeInTheDocument();
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «hides the client list and the add button when the plan removed those permissions»।
    it("Reseller client table: hides the client list and the add button when the plan removed those permissions", () => {
        clientAccess.list = false;
        clientAccess.create = false;
        queryCalls.length = 0;

        const { unmount } = render(<ClientTable />);

        expect(screen.getByText("subscription.feature_not_in_plan")).toBeInTheDocument();
        expect(screen.queryByText("has-create")).not.toBeInTheDocument();
        expect(queryCalls[0]?.enabled).toBe(false);
        unmount();

        clientAccess.list = true;
        queryCalls.length = 0;
        render(<ClientTable />);
        expect(screen.getByText("report-only")).toBeInTheDocument();
        expect(screen.queryByText("has-create")).not.toBeInTheDocument();
    });
});
