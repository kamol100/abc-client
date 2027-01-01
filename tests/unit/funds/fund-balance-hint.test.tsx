/**
 * The balance beside the label of a fund dropdown: the real FormBuilder and dropdown, with only
 * the network faked. `/dropdown-funds` answers each fund with its balance.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import FormBuilder from "@/components/form-wrapper/form-builder";
import type { FormFieldConfig } from "@/components/form-wrapper/form-builder-type";
import { fundBalanceHint } from "@/components/funds/fund-balance-hint";
import { fieldById, mockApi, renderWithClient, stubBrowserApis } from "../form/builder/harness";

vi.mock("@/app/actions", () => ({ useFetch: vi.fn() }));
vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));
vi.mock("react-toastify", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const FUNDS = [
    { id: 4, uuid: "f-4", name: "Cash", balance: 1220 },
    { id: 9, uuid: "f-9", name: "Bank", balance: "56000.50" },
    { id: 12, uuid: "f-12", name: "Petty", balance: null },
];

const fundField: FormFieldConfig = {
    type: "dropdown",
    name: "fund_id",
    label: { labelText: "expense.fund.label" },
    api: "/dropdown-funds",
    valueKey: "fund",
    valueMapping: { idKey: "id", labelKey: "name" },
    selectedHint: fundBalanceHint,
};

const renderForm = (props: { mode?: "create" | "edit"; data?: Record<string, unknown>; fields?: FormFieldConfig[] } = {}) =>
    renderWithClient(
        <FormBuilder
            formSchema={props.fields ?? [fundField]}
            schema={z.object({}).passthrough()}
            api="/expenses"
            method="POST"
            mode={props.mode ?? "create"}
            data={props.data}
        />,
    );

const ready = () => waitFor(() => expect(fieldById("fund_id")).toHaveAttribute("role", "combobox"));
const balance = () => screen.queryByTestId("fund-balance");

describe("fund balance beside a fund dropdown label", () => {
    beforeEach(() => {
        stubBrowserApis();
        mockApi((request) =>
            request.url.startsWith("/dropdown-funds") ? { success: true, data: FUNDS } : undefined,
        );
    });

    // কেন: ফান্ড বাছলে তার ব্যালেন্স দেখা যায়, অন্য ফান্ড বাছলে বদলায়; লেবেলের লাইনেই থাকে, তাই ফর্ম নড়ে না।
    it("Choose a fund, then another: the chosen fund's balance shows beside the label and follows the choice", async () => {
        const user = userEvent.setup();
        renderForm();
        await ready();

        // Nothing chosen: no amount.
        expect(balance()).toBeNull();

        await user.click(screen.getByRole("combobox"));
        await user.click(await screen.findByText("Cash"));
        expect(balance()).toHaveTextContent("fund.balance.label: ৳1,220");
        // It is part of the label's line, not a line of its own under the field.
        expect(balance()?.closest("label")).toHaveTextContent("expense.fund.label");

        await user.click(screen.getByRole("combobox"));
        await user.click(await screen.findByText("Bank"));
        expect(balance()).toHaveTextContent("fund.balance.label: ৳56,000.5");
    });

    // কেন: এডিট ফর্ম খুললে আগে থেকে বাছা ফান্ডের ব্যালেন্স দেখা যায়; ব্যালেন্স অজানা হলে কিছু দেখায় না।
    it("Open an edit form with a fund already set: its balance shows; a fund with no known balance shows none", async () => {
        const user = userEvent.setup();
        renderForm({ mode: "edit", data: { fund: { id: 9, name: "Bank" } } });
        await ready();

        await waitFor(() => expect(balance()).toHaveTextContent("৳56,000.5"));

        await user.click(screen.getByRole("combobox"));
        await user.click(await screen.findByText("Petty"));
        expect(balance()).toBeNull();
    });

    // কেন: API ছাড়া লক করা ফান্ডের ব্যালেন্স অপশনের meta থেকে আসে (প্রোফাইলের ফান্ড)।
    it("Fund locked to the user's own fund (no API list): the balance comes from the option itself", async () => {
        renderForm({
            fields: [{
                type: "dropdown",
                name: "fund_id",
                label: { labelText: "expense.fund.label" },
                options: [{ value: 4, label: "Cash", meta: { balance: 300 } }],
                defaultValue: 4,
                isDisabled: true,
                selectedHint: fundBalanceHint,
            }],
        });
        await ready();

        await waitFor(() => expect(balance()).toHaveTextContent("৳300"));
    });
});
