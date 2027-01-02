import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ClientInvoicePeriodField from "@/components/clients/client-invoice-period-field";

const state = vi.hoisted(() => ({
    params: undefined as Record<string, unknown> | undefined,
    enabled: undefined as boolean | undefined,
    preview: null as null | Record<string, unknown>,
}));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string, values?: Record<string, unknown>) => (values?.days !== undefined ? `${key}:${values.days}` : key),
    }),
}));
vi.mock("@/hooks/use-api-query", () => ({
    default: ({ params, enabled }: { params?: Record<string, unknown>; enabled?: boolean }) => {
        state.params = params;
        state.enabled = enabled;
        return {
            data: enabled && state.preview ? { success: true, data: state.preview } : undefined,
            isFetching: false,
            isPlaceholderData: false,
        };
    },
}));

function Form({ values, children }: { values: Record<string, unknown>; children: ReactNode }) {
    const methods = useForm({ defaultValues: values });
    return <FormProvider {...methods}>{children}</FormProvider>;
}

function renderField(values: Record<string, unknown>) {
    return render(
        <Form values={values}>
            <ClientInvoicePeriodField name="invoice_period" />
        </Form>,
    );
}

describe("Client invoice period field", () => {
    beforeEach(() => {
        state.preview = {
            enabled: true,
            package_price: 500,
            remaining_days: 9,
            full_month_amount: 500,
            rest_of_month_amount: 150,
        };
    });

    // প্যাকেজ বাছাই করলে পুরো মাস ও বাকি দিনের টাকা দেখায় এবং পুরো মাস আগে থেকে বাছাই থাকে কিনা যাচাই করি।
    it("Client invoice period: shows both amounts for the chosen package with full month selected", () => {
        renderField({ package_id: 12, invoice_period: "full_month" });

        expect(state.params).toEqual({ package_id: "12" });
        expect(state.enabled).toBe(true);
        expect(screen.getByText(/client\.invoice_period\.rest_of_month:9/)).toBeInTheDocument();
        expect(screen.getByText(/500/)).toBeInTheDocument();
        expect(screen.getByText(/150/)).toBeInTheDocument();
        expect(screen.getByRole("radio", { name: /full_month/ })).toBeChecked();
    });

    // প্যাকেজ না থাকলে প্রিভিউ চাওয়া হয় না কিনা যাচাই করি।
    it("Client invoice period: does not ask for amounts before a package is chosen", () => {
        renderField({ package_id: null, invoice_period: "full_month" });

        expect(state.enabled).toBe(false);
    });

    // মাসে বাকি দিন না থাকলে বাকি দিনের অপশন বন্ধ থাকে এবং পুরো মাসে ফিরে যায় কিনা যাচাই করি।
    it("Client invoice period: disables rest of month when no days are left and falls back to full month", () => {
        state.preview = { ...state.preview, remaining_days: 0, rest_of_month_amount: 0 };
        renderField({ package_id: 12, invoice_period: "rest_of_month" });

        expect(screen.getByRole("radio", { name: /rest_of_month/ })).toBeDisabled();
        expect(screen.getByRole("radio", { name: /full_month/ })).toBeChecked();
    });
});
