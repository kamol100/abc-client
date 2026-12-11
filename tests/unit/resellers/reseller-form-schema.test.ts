import { describe, expect, it } from "vitest";
import { ResellerFormFieldSchema, resellerImageFields } from "@/components/resellers/reseller-form-schema";
import { getResellerFormSchema } from "@/components/resellers/reseller-type";

const fieldNames = (mode: "create" | "edit" = "create") =>
    ResellerFormFieldSchema({ mode }).flatMap((section) => section.form.map((field) => field.name));

const validReseller = {
    name: "Demo Reseller",
    username: "demo",
    password: "secret99",
    phone: "01700000000",
    network_id: 1,
};

describe("ResellerFormFieldSchema", () => {
    // রিসেলারের তথ্য ও সেটিংস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «adds an agent dropdown and hides commission until an agent is selected»।
    it("Reseller form schema: adds an agent dropdown and hides commission until an agent is selected", () => {
        const billing = ResellerFormFieldSchema().find(
            (section) => section.name === "reseller.sections.billing_information"
        );
        const agent = billing?.form.find((field) => field.name === "agent_id");
        const commission = billing?.form.find((field) => field.name === "commission");
        const countCommission = billing?.form.find((field) => field.name === "count_commission");

        expect(agent).toMatchObject({
            type: "dropdown",
            api: "/dropdown-agents",
            valueKey: "agent",
            valueMapping: { idKey: "id", labelKey: "name" },
            populate: [{ field: "commission", from: "commission" }],
        });
        expect(commission).toMatchObject({
            type: "number",
            label: { labelText: "reseller.commission.label", labelSuffix: "%" },
            visibleWhen: { field: "agent_id", resetValue: null },
        });
        expect(countCommission).toMatchObject({
            type: "switch",
            visibleWhen: { field: "agent_id", resetValue: false },
        });
    });

    // রিসেলারের তথ্য ও সেটিংস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «puts avatar and nid uploads after join date and drops the nid number field»।
    it("Reseller form schema: puts avatar and nid uploads after join date and drops the nid number field", () => {
        const advance = ResellerFormFieldSchema().find(
            (section) => section.name === "reseller.sections.advance_information"
        );
        const names = advance?.form.map((field) => field.name) ?? [];
        const joinDateIndex = names.indexOf("join_date");

        expect(names[joinDateIndex + 1]).toBe("reseller_images");
        expect(advance?.form[joinDateIndex + 1]).toMatchObject({
            type: "slot",
            name: "reseller_images",
            slot: "reseller_images",
            className: "col-span-full",
        });
        expect(resellerImageFields.map((field) => field.name)).toEqual(["avatar", "nid_front", "nid_back"]);
        expect(fieldNames()).not.toContain("nid");
        expect(fieldNames("edit")).not.toContain("nid");
    });

    // রিসেলারের তথ্য ও সেটিংস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «drops marital status, blood group, and date of birth»।
    it("Reseller form schema: drops marital status, blood group, and date of birth", () => {
        const removed = ["marital_status", "blood_group", "date_of_birth"];

        expect(fieldNames()).not.toEqual(expect.arrayContaining(removed));
        for (const name of removed) {
            expect(fieldNames()).not.toContain(name);
            expect(fieldNames("edit")).not.toContain(name);
        }
    });
});

describe("getResellerFormSchema", () => {
    // রিসেলারের তথ্য ও সেটিংস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «accepts a reseller with an agent and commission»।
    it("Reseller form schema: accepts a reseller with an agent and commission", () => {
        const parsed = getResellerFormSchema("edit").parse({
            ...validReseller,
            agent_id: "7",
            commission: "15",
            count_commission: true,
        });

        expect(parsed).toMatchObject({
            agent_id: 7,
            commission: 15,
            count_commission: true,
        });
    });

    // রিসেলারের তথ্য ও সেটিংস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «allows an empty agent and defaults count commission to false»।
    it("Reseller form schema: allows an empty agent and defaults count commission to false", () => {
        const parsed = getResellerFormSchema("edit").parse(validReseller);

        expect(parsed.agent_id).toBeNull();
        expect(parsed.commission).toBeNull();
        expect(parsed.count_commission).toBe(false);
    });

    // রিসেলারের তথ্য ও সেটিংস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «requires commission when an agent is selected and rejects a negative commission»।
    it("Reseller form schema: requires commission when an agent is selected and rejects a negative commission", () => {
        const missing = getResellerFormSchema("edit").safeParse({
            ...validReseller,
            agent_id: 7,
            commission: null,
        });
        const negative = getResellerFormSchema("edit").safeParse({
            ...validReseller,
            agent_id: 7,
            commission: -1,
        });

        expect(missing.success).toBe(false);
        expect(negative.success).toBe(false);
        if (!missing.success) {
            expect(missing.error.issues.map((issue) => issue.path[0])).toContain("commission");
        }
        if (!negative.success) {
            expect(negative.error.issues.map((issue) => issue.path[0])).toContain("commission");
        }
    });

    // পুরনো দুর্বল পাসওয়ার্ড লোড হলেও রিসেলার এডিট সেভ আটকাবে না, কারণ এডিট ফর্মে পাসওয়ার্ড ঘর নেই।
    it("Reseller form schema: edit accepts a reseller whose stored password is weak", () => {
        const result = getResellerFormSchema("edit").safeParse({ ...validReseller, password: "123456" });

        expect(result.success).toBe(true);
    });

    // নতুন রিসেলার তৈরির সময় দুর্বল পাসওয়ার্ড এখনও বাতিল হয় কিনা যাচাই করি।
    it("Reseller form schema: create rejects a weak password", () => {
        const result = getResellerFormSchema("create").safeParse({ ...validReseller, password: "123456" });

        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues.map((issue) => issue.path[0])).toContain("password");
        }
    });
});
