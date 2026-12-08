import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ClientBindOnuDialog from "@/components/clients/client-bind-onu-dialog";

const state = vi.hoisted(() => ({
    permissions: [] as string[],
    current: [] as unknown[],
    queryUrl: "" as string,
    queryEnabled: undefined as boolean | undefined,
    submit: null as null | ((payload: Record<string, unknown>) => Promise<unknown>),
    fieldApi: "" as string | undefined,
}));
const useFetchMock = vi.fn();

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/context/app-provider", () => ({
    usePermissions: () => ({ hasPermission: (name: string) => state.permissions.includes(name) }),
}));
vi.mock("@/app/actions", () => ({ useFetch: (args: unknown) => useFetchMock(args) }));
vi.mock("@/hooks/use-api-query", () => ({
    default: ({ url, enabled }: { url: string; enabled?: boolean }) => {
        state.queryUrl = url;
        state.queryEnabled = enabled;
        return { data: enabled ? { success: true, data: { data: state.current } } : undefined };
    },
}));
vi.mock("@/components/my-dialog", () => ({
    MyDialog: ({ title, children, open }: { title: string; children: ReactNode; open: boolean }) =>
        open ? <div role="dialog" aria-label={title}>{children}</div> : null,
}));
vi.mock("@/components/form-wrapper/form-builder", () => ({
    default: ({ formSchema, onSubmit }: { formSchema: { api?: string }[]; onSubmit: (payload: Record<string, unknown>) => Promise<unknown> }) => {
        state.submit = onSubmit;
        state.fieldApi = formSchema[0]?.api;
        return <form aria-label="bind-form" />;
    },
}));

function renderDialog() {
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    render(
        <QueryClientProvider client={queryClient}>
            <ClientBindOnuDialog client={{ name: "Rahim" }} clientUuid="client-uuid-1" open onOpenChange={() => undefined} />
        </QueryClientProvider>,
    );
    return { invalidate };
}

describe("Client bind ONU dialog", () => {
    beforeEach(() => {
        state.permissions = ["clients.onu-bind", "onus.access"];
        state.current = [];
        state.submit = null;
        useFetchMock.mockReset();
    });

    // ডায়ালগে ক্লায়েন্টের বর্তমান ONU দেখায় এবং ONU তালিকা /dropdown-onus থেকে আসে কি না যাচাই করি।
    it("Client bind ONU: show the client's current ONU and pick from the ONU list", () => {
        state.current = [{ id: "onu-1", name: "EPON0/1:4", label: null, serial: null, mac: "02:4A:11:5C:7E:01" }];
        renderDialog();

        expect(state.queryUrl).toBe("onus?client_uuid=client-uuid-1");
        expect(screen.getByText("EPON0/1:4")).toBeInTheDocument();
        expect(screen.getByText(/02:4A:11:5C:7E:01/)).toBeInTheDocument();
        expect(state.fieldApi).toBe("/dropdown-onus");
    });

    // ONU দেখার পারমিশন না থাকলে বর্তমান ONU খোঁজা হয় না এবং "কোনো ONU নেই" দেখায় কি না যাচাই করি।
    it("Client bind ONU: skip the current ONU lookup without onus.access", () => {
        state.permissions = ["clients.onu-bind"];
        renderDialog();

        expect(state.queryEnabled).toBe(false);
        expect(screen.getByText("client.bind_onu.none")).toBeInTheDocument();
    });

    // সংরক্ষণে এই ক্লায়েন্টের ঠিকানায় বেছে নেওয়া ONU পাঠায় এবং ONU ও ক্লায়েন্ট তালিকা রিফ্রেশ করে কি না যাচাই করি।
    it("Client bind ONU: save binds the picked ONU to this client and refreshes the lists", async () => {
        useFetchMock.mockResolvedValue({ success: true, data: { id: "onu-9" } });
        const { invalidate } = renderDialog();

        await state.submit?.({ onu_id: "onu-9" });

        expect(useFetchMock).toHaveBeenCalledWith({ url: "/clients/client-uuid-1/onu", method: "PUT", data: { onu_id: "onu-9" } });
        expect(invalidate).toHaveBeenCalledWith({ queryKey: ["onus"] });
        expect(invalidate).toHaveBeenCalledWith({ queryKey: ["clients"] });
    });

    // API ব্যর্থ হলে সংরক্ষণ থেমে যায় (ফর্ম খোলা থাকে) কি না যাচাই করি।
    it("Client bind ONU: a refused save throws so the form stays open", async () => {
        useFetchMock.mockResolvedValue({ success: false, message: "The selected onu id is invalid." });
        renderDialog();

        await expect(state.submit?.({ onu_id: "onu-9" })).rejects.toMatchObject({ success: false });
    });
});
