import { describe, expect, it } from "vitest";
import ClientFilterSchema, { type ClientFilterOptions } from "@/components/clients/client-filter-schema";

/** The quick filter's choices for these options. */
const quickOptions = (options: ClientFilterOptions = {}) => {
    const field = ClientFilterSchema(options).find((candidate) => candidate.name === "quick_filter");
    return field && "options" in field ? field.options : undefined;
};
const quickValues = (options: ClientFilterOptions = {}) => quickOptions(options)?.map((option) => option.value);

describe("ClientFilterSchema", () => {
    // বিলিং ধরন আর একই নম্বরের ফিল্টার এখন একটি "দ্রুত ফিল্টার"-এর ভেতরে: একবারে একটি বাছাই, API-র quick_filter মান পাঠায় কি না যাচাই করি।
    it("Client filter schema: one quick filter replaces billing type and sends the quick_filter key the API expects", () => {
        const fields = ClientFilterSchema();
        const quick = fields.find((field) => field.name === "quick_filter");

        expect(fields.some((field) => field.name === "billing_type" || field.name === "shared_phone")).toBe(false);
        expect(quick).toMatchObject({
            type: "dropdown",
            placeholder: "client.quick_filter.placeholder",
            isClearable: true,
        });
        expect(quickOptions()).toEqual([
            { value: "billing_auto", label: "client.quick_filter.options.billing_auto" },
            { value: "billing_manual", label: "client.quick_filter.options.billing_manual" },
            { value: "no_invoice_this_month", label: "client.quick_filter.options.no_invoice_this_month" },
            { value: "invoice_due", label: "client.quick_filter.options.invoice_due" },
            { value: "invoice_paid", label: "client.quick_filter.options.invoice_paid" },
            { value: "expired_active", label: "client.quick_filter.options.expired_active" },
            { value: "wallet_advance", label: "client.quick_filter.options.wallet_advance" },
            { value: "due_sms_sent", label: "client.quick_filter.options.due_sms_sent" },
            { value: "no_onu", label: "client.quick_filter.options.no_onu" },
            { value: "linked", label: "client.quick_filter.options.linked" },
        ]);
    });

    // লক করা ক্লায়েন্ট শুধু অ্যাডমিন দেখে, তাই "লক করা" বাছাই শুধু চাওয়া হলে আসে।
    it("Client filter schema: Locked is offered only where asked for", () => {
        const values = (showLocked: boolean) => quickValues({ showLocked });

        expect(values(false)).not.toContain("locked");
        expect(values(true)).toContain("locked");
    });
});

describe("ClientFilterSchema network and package filters", () => {
    // কোম্পানিতে একাধিক নেটওয়ার্ক থাকলে নেটওয়ার্ক ফিল্টার দেখায়, একটি থাকলে লুকায়।
    it("Build client filters - one or many networks: the network dropdown shows only for many", () => {
        const names = (showNetwork: boolean) => ClientFilterSchema({ showNetwork }).map((field) => field.name);

        expect(names(true)).toContain("network_id");
        expect(names(false)).not.toContain("network_id");
    });

    // প্যাকেজ ফিল্টার তালিকার ক্লায়েন্টদের প্যাকেজ নিয়ে আসে এবং মুছে ফেলা যায়।
    it("Build client filters - package dropdown: loads the listed clients' packages and can be cleared", () => {
        expect(ClientFilterSchema().find((field) => field.name === "package_id")).toMatchObject({
            type: "dropdown",
            placeholder: "client.package.filter_placeholder",
            api: "/dropdown-client-packages",
            isClearable: true,
        });
    });

    // একই নম্বর অথচ লিংক করা নেই এমন ক্লায়েন্টের পর্যালোচনা বাছাই শুধু চাওয়া হলে দ্রুত ফিল্টারে আসে, আর API-র shared_phone_unlinked পাঠায় কি না যাচাই করি।
    it("Client filter schema: the Same number, not linked choice is offered only where asked for and sends shared_phone_unlinked", () => {
        const values = (showSharedPhone: boolean) => quickValues({ showSharedPhone });

        expect(values(false)).not.toContain("shared_phone_unlinked");
        expect(values(true)?.at(-1)).toBe("shared_phone_unlinked");
    });
});
