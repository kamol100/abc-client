import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ClientPaymentLinkDialog from "@/components/clients/client-payment-link-dialog";

const api = vi.hoisted(() => ({
    result: {} as { data?: unknown; isLoading?: boolean; isError?: boolean },
    calls: [] as Array<{ url: string; enabled?: boolean }>,
}));
const copyTextToClipboard = vi.hoisted(() => vi.fn<(value: string) => Promise<boolean>>());
const toastSuccess = vi.hoisted(() => vi.fn());

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string, values?: Record<string, unknown>) => (values ? `${key}:${JSON.stringify(values)}` : key),
    }),
}));

vi.mock("@/hooks/use-api-query", () => ({
    default: (options: { url: string; enabled?: boolean }) => {
        api.calls.push(options);
        return api.result;
    },
}));

vi.mock("@/lib/helper/helper", async (original) => ({
    ...(await original<typeof import("@/lib/helper/helper")>()),
    copyTextToClipboard,
}));

vi.mock("react-toastify", () => ({ toast: { success: toastSuccess, error: vi.fn() } }));

const LINK = "https://genfive.isptik.com/pay/vFhpaw";

function renderDialog(open = true) {
    return render(
        <ClientPaymentLinkDialog
            client={{ name: "Rahim" }}
            clientUuid="client-uuid"
            dueAmount={1250}
            open={open}
            onOpenChange={() => {}}
        />,
    );
}

describe("ClientPaymentLinkDialog", () => {
    beforeEach(() => {
        api.calls = [];
        api.result = { data: { success: true, data: { url: LINK, expires_at: "2026-12-31T23:59:59+06:00" } } };
        copyTextToClipboard.mockReset();
        toastSuccess.mockReset();
    });

    // ডায়ালগ খুললে ক্লায়েন্টের পেমেন্ট লিংক, মোট বকেয়া ও লিংক কতদিন চলবে তা দেখায় কি না যাচাই করি।
    it("Payment link dialog: shows the client's link, the total due and the last day the link works", () => {
        renderDialog();

        expect(screen.getByTestId("payment-link-url")).toHaveTextContent(LINK);
        expect(screen.getByTestId("payment-link-due")).toHaveTextContent("1,250");
        expect(screen.getByText(/client\.payment_link\.open_until.*31 Dec 2026/)).toBeInTheDocument();
        expect(api.calls.at(-1)).toMatchObject({ url: "clients/client-uuid/payment-link", enabled: true });
    });

    // কপি আইকনে চাপলে লিংকটি ক্লিপবোর্ডে কপি হয় এবং "লিংক কপি হয়েছে" বার্তা দেখায় কি না যাচাই করি।
    it("Payment link dialog: the copy button copies the link and says it was copied", async () => {
        const user = userEvent.setup();
        copyTextToClipboard.mockResolvedValue(true);
        renderDialog();

        await user.click(screen.getByTestId("payment-link-copy"));

        await waitFor(() => expect(copyTextToClipboard).toHaveBeenCalledWith(LINK));
        expect(toastSuccess).toHaveBeenCalledWith("client.payment_link.copied");
    });

    // লিংক না পেলে কপি বোতাম বন্ধ থাকে ও ত্রুটি বার্তা দেখায়, আর ডায়ালগ বন্ধ থাকলে লিংক চাওয়া হয় না কি না যাচাই করি।
    it("Payment link dialog: without a link the copy button is off, and a closed dialog does not ask for one", () => {
        api.result = { isError: true };
        const { unmount } = renderDialog();

        expect(screen.getByText("client.payment_link.failed")).toBeInTheDocument();
        expect(screen.getByTestId("payment-link-copy")).toBeDisabled();
        unmount();

        api.calls = [];
        renderDialog(false);
        expect(api.calls.every((call) => call.enabled === false)).toBe(true);
    });
});
