import { describe, expect, it } from "vitest";
import ClientFilterSchema from "@/components/clients/client-filter-schema";

describe("ClientFilterSchema", () => {
    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «filters by the billing_type query the API expects»।
    it("Client filter schema: filters by the billing_type query the API expects", () => {
        const billingType = ClientFilterSchema().find((field) => field.name.trim() === "billing_type");

        expect(billingType).toMatchObject({
            type: "dropdown",
            name: "billing_type",
            placeholder: "client.billing_type.placeholder",
            options: [
                { value: "auto", label: "common.auto" },
                { value: "manual", label: "common.manual" },
                { value: "no_invoice_this_month", label: "common.no_invoice_this_month" },
            ],
        });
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

    // একই নম্বর অথচ লিংক করা নেই এমন ক্লায়েন্টের পর্যালোচনা ফিল্টার শুধু চাওয়া হলে দেখায়, আর API-র shared_phone=1 পাঠায় কি না যাচাই করি।
    it("Client filter schema: the Same number, not linked filter is offered only where asked for and sends shared_phone 1", () => {
        expect(ClientFilterSchema().some((field) => field.name === "shared_phone")).toBe(false);

        const review = ClientFilterSchema({ showSharedPhone: true }).find((field) => field.name === "shared_phone");
        expect(review).toMatchObject({
            type: "dropdown",
            options: [{ value: 1, label: "client.shared_phone.not_linked" }],
        });
    });
});
