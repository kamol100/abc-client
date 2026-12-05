import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ClientSwitchDialog from "@/components/clients/client-switch-dialog";
import { ClientRow } from "@/components/clients/client-type";

const harness = vi.hoisted(() => ({
    mutateAsync: vi.fn(),
    mutation: null as { url?: string; method?: string; invalidateKeys?: string } | null,
}));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string) => key,
    }),
}));

vi.mock("@/hooks/use-api-mutation", () => ({
    default: (options: { url?: string; method?: string; invalidateKeys?: string }) => {
        harness.mutation = options;
        return {
            mutateAsync: harness.mutateAsync,
            isPending: false,
        };
    },
}));

vi.mock("@/components/controls/select-input", () => ({
    SelectInput: function MockSelect({
        id,
        api,
        isDisabled,
        onChange,
    }: {
        id: string;
        api?: string;
        isDisabled?: boolean;
        onChange: (value: number) => void;
    }) {
        const value = id === "reseller_id" ? 7 : 31;
        return (
            <button type="button" data-api={api ?? ""} disabled={isDisabled} onClick={() => onChange(value)}>
                {id === "reseller_id" ? "pick-reseller" : "pick-package"}
            </button>
        );
    },
}));

vi.mock("@/components/ui/dialog", () => ({
    DialogTitle: ({ children }: { children?: ReactNode }) => <h2>{children}</h2>,
    DialogDescription: ({ children }: { children?: ReactNode }) => <p>{children}</p>,
}));

vi.mock("@/components/my-dialog", () => ({
    MyDialog: ({
        children,
        footer,
        open,
    }: {
        children?: ReactNode;
        footer?: (props: { close: () => void; loading: boolean }) => ReactNode;
        open?: boolean;
    }) =>
        open ? (
            <div>
                {children}
                {footer?.({ close: () => undefined, loading: false })}
            </div>
        ) : null,
}));

const client: ClientRow = {
    id: "client-uuid",
    name: "Karim",
    pppoe_username: "karim01",
    phone: "01700000000",
    network_id: 4,
};

describe("ClientSwitchDialog", () => {
    beforeEach(() => {
        harness.mutateAsync.mockReset();
        harness.mutateAsync.mockResolvedValue({});
        harness.mutation = null;
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps switch disabled until a reseller and one of its packages are selected, then moves the client»।
    it("Client switch dialog: keeps switch disabled until a reseller and one of its packages are selected, then moves the client", async () => {
        const user = userEvent.setup();
        render(<ClientSwitchDialog client={client} open onOpenChange={() => undefined} />);

        expect(screen.getByText("Karim")).toBeInTheDocument();
        expect(screen.getByText("karim01")).toBeInTheDocument();
        expect(screen.getByText("01700000000")).toBeInTheDocument();

        const switchButton = screen.getByRole("button", { name: "client.switch_reseller.submit" });
        expect(switchButton).toBeDisabled();

        // The package list waits for a reseller: it is that reseller's packages on the client's network.
        const packageSelect = screen.getByRole("button", { name: "pick-package" });
        expect(packageSelect).toBeDisabled();

        await user.click(screen.getByRole("button", { name: "pick-reseller" }));
        expect(switchButton).toBeDisabled();
        expect(screen.getByRole("button", { name: "pick-package" })).toHaveAttribute(
            "data-api",
            "/dropdown-network-packages/4?reseller=7",
        );

        await user.click(screen.getByRole("button", { name: "pick-package" }));
        expect(switchButton).toBeEnabled();

        await user.click(switchButton);

        expect(harness.mutation).toMatchObject({
            url: "/clients/client-uuid/switch-reseller",
            method: "POST",
            invalidateKeys: "clients,reseller-clients",
        });
        expect(harness.mutateAsync).toHaveBeenCalledWith({ reseller_id: 7, package_id: 31 });
    });
});
