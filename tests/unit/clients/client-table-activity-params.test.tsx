import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import ClientTable from "@/components/clients/client-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";

type ClientCountStubProps = {
    params?: Record<string, string>;
    onSelect?: (filter: "online" | "offline" | "disabled" | null) => void;
};

const listParams = vi.hoisted(() => ({ last: undefined as Record<string, string> | undefined }));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ replace: vi.fn() }),
}));

vi.mock("@/components/ui/sidebar", () => ({
    useSidebar: () => ({ isMobile: false }),
}));

vi.mock("@/components/clients/client-column", () => ({
    useClientColumns: () => [],
}));

// The counts stub shows the params it gets and lets the test pick "online".
vi.mock("next/dynamic", () => ({
    default: () =>
        function ClientCountStub({ params, onSelect }: ClientCountStubProps) {
            return (
                <div>
                    <span data-testid="count-params">{JSON.stringify(params ?? null)}</span>
                    <button type="button" onClick={() => onSelect?.("online")}>
                        pick-online
                    </button>
                </div>
            );
        },
}));

vi.mock("@/components/clients/client-online-status-cell", () => ({
    ClientOnlineStatusProvider: ({ children }: { children: ReactNode }) => children,
}));

vi.mock("@/context/app-provider", () => ({
    useProfile: () => ({ profile: {} }),
    useSettings: () => ({ settings: {} }),
    usePermissions: () => ({ hasPermission: (name: string) => name === "clients.access" }),
}));

vi.mock("@/hooks/use-api-query", () => ({
    default: (options: { params?: Record<string, string> }) => {
        listParams.last = options.params;
        return {
            data: { data: { data: [], pagination: { total: 0 } } },
            isLoading: false,
            isFetching: false,
            setCurrentPage: vi.fn(),
        };
    },
}));

vi.mock("@/components/clients/use-has-many-networks", () => ({
    useHasManyNetworks: () => false,
}));

vi.mock("@/components/settings/ui/settings-button", () => ({
    SettingsButton: () => null,
}));

vi.mock("@/components/data-table/data-table", () => ({
    DataTable: ({ toolbar, setFilter }: { toolbar?: DataTableToolbarConfig; setFilter?: (value: string) => void }) => (
        <div>
            {toolbar?.start?.map((item) => <div key={item.key}>{item.node}</div>)}
            <button type="button" onClick={() => setFilter?.("zone_id=5&status=1")}>
                filter-zone
            </button>
        </div>
    ),
}));

describe("ClientTable activity counts", () => {
    // জোন ও স্ট্যাটাস ফিল্টার দিলে গণনাও সেই ফিল্টার পায়, কিন্তু বাছাই করা অনলাইন গণনা নিজের অনুরোধে যায় না কিনা যাচাই করে
    it("Client table counts: passes the list filters to the counts but leaves out the selected count", () => {
        render(<ClientTable createdAt="" />);

        expect(screen.getByTestId("count-params")).toHaveTextContent("null");

        fireEvent.click(screen.getByText("filter-zone"));
        expect(screen.getByTestId("count-params")).toHaveTextContent('{"zone_id":"5","status":"1"}');

        fireEvent.click(screen.getByText("pick-online"));
        expect(listParams.last).toEqual({ zone_id: "5", status: "1", connection: "online" });
        expect(screen.getByTestId("count-params")).toHaveTextContent('{"zone_id":"5","status":"1"}');
    });
});
