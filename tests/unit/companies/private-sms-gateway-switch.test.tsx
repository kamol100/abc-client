import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PrivateSmsGatewaySwitch from "@/components/companies/sms-gateway-access/private-sms-gateway-switch";

const mutate = vi.fn();
const useApiMutationMock = vi.fn((_options: unknown) => ({ mutate, isPending: false }));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string) => key,
    }),
}));

vi.mock("@/hooks/use-api-mutation", () => ({
    default: (options: unknown) => useApiMutationMock(options),
}));

vi.mock("@/components/my-dialog", () => ({
    MyDialog: ({
        open,
        children,
        confirmText,
        onConfirm,
    }: {
        open: boolean;
        children?: ReactNode;
        confirmText?: string;
        onConfirm?: () => void;
    }) =>
        open ? (
            <div role="alertdialog">
                {children}
                <button type="button" onClick={() => onConfirm?.()}>
                    {confirmText}
                </button>
            </div>
        ) : null,
}));

const renderSwitch = (allowed: boolean, provider: "isptik" | "private" | null) =>
    render(
        <PrivateSmsGatewaySwitch
            url="companies/company-uuid/sms-gateway-access"
            name="Green Fiber"
            allowed={allowed}
            provider={provider}
            invalidateKeys="companies"
        />
    );

describe("own SMS gateway switch", () => {
    beforeEach(() => {
        mutate.mockClear();
        useApiMutationMock.mockClear();
    });

    // অনুমতি না থাকা কোম্পানিতে সুইচ চালু করলে সঙ্গে সঙ্গে allowed=true পাঠানো হয় কি না যাচাই করি।
    it("Own SMS gateway switch - turn on: sends allowed true to the company address at once", () => {
        renderSwitch(false, "isptik");

        expect(screen.getByText("company.sms_gateway_access.not_allowed")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("switch"));

        expect(useApiMutationMock).toHaveBeenCalledWith(
            expect.objectContaining({ url: "companies/company-uuid/sms-gateway-access", method: "PUT" })
        );
        expect(mutate).toHaveBeenCalledWith({ allowed: true }, expect.anything());
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });

    // ISPTIK-এ থাকা কোম্পানির অনুমতি বন্ধ করলে কোনো নিশ্চিতকরণ ছাড়াই allowed=false পাঠানো হয় কি না যাচাই করি।
    it("Own SMS gateway switch - turn off for an account on ISPTIK: sends allowed false without asking", () => {
        renderSwitch(true, "isptik");

        fireEvent.click(screen.getByRole("switch"));

        expect(mutate).toHaveBeenCalledWith({ allowed: false }, expect.anything());
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });

    // নিজের গেটওয়েতে থাকা কোম্পানির অনুমতি বন্ধ করার আগে নিশ্চিত করতে বলে, নিশ্চিত করলে তবেই পাঠায় কি না যাচাই করি।
    it("Own SMS gateway switch - turn off for an account on its own gateway: asks first, then sends allowed false", () => {
        renderSwitch(true, "private");

        fireEvent.click(screen.getByRole("switch"));

        expect(screen.getByRole("alertdialog")).toHaveTextContent("company.sms_gateway_access.confirm_off_description");
        expect(mutate).not.toHaveBeenCalled();

        fireEvent.click(screen.getByText("company.sms_gateway_access.confirm_off"));
        expect(mutate).toHaveBeenCalledWith({ allowed: false }, expect.anything());
    });
});
