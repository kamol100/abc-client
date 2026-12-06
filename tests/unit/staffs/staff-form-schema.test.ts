import { describe, expect, it, vi } from "vitest";
import StaffFormSchema, { staffImageFields } from "@/components/staffs/staff-form-schema";
import { StaffFormSchema as StaffSchema } from "@/components/staffs/staff-type";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (value: string) => value,
  }),
}));

describe("StaffFormSchema", () => {
  // স্টাফের তথ্য ও অ্যাকাউন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «puts photo and nid uploads in the advance section»।
  it("Staff form schema: puts photo and nid uploads in the advance section", () => {
    const sections = StaffFormSchema({});
    const advance = sections.find((section) => section.name === "common.advance_information");
    const names = sections.flatMap((section) => section.form.map((field) => field.name));

    expect(advance?.form).toEqual([
      {
        type: "slot",
        name: "staff_images",
        slot: "staff_images",
        className: "col-span-full",
      },
    ]);
    expect(staffImageFields.map((field) => field.name)).toEqual(["photo", "nid_front", "nid_back"]);
    expect(names).not.toContain("nid");
  });

  // স্টাফের তথ্য ও অ্যাকাউন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «assigns zones from the basic section»।
  it("Staff form schema: assigns zones from the basic section", () => {
    const sections = StaffFormSchema({});
    const basic = sections.find((section) => section.name === "common.basic_information");
    const zones = basic?.form.find((field) => field.name === "zone_ids");

    expect(zones).toMatchObject({
      type: "dropdown",
      name: "zone_ids",
      label: { labelText: "staff.zones.label" },
      placeholder: "staff.zones.placeholder",
      api: "/dropdown-zones",
      isMulti: true,
      valueMapping: { idKey: "id", labelKey: "name" },
      valueKey: "zones",
    });
  });

  // স্টাফের তথ্য ও অ্যাকাউন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «does not require an empty salary row»।
  it("Staff form schema: does not require an empty salary row", () => {
    const sections = StaffFormSchema({});
    const salary = sections.find((section) => section.name === "common.salary_information");
    const arrays = salary?.form.filter((field) => field.type === "fieldArray") ?? [];

    expect(arrays.map((field) => field.name)).toEqual(["salary_items", "salary_deductions"]);
    for (const field of arrays) {
      if (field.type !== "fieldArray") continue;
      expect(field.minItems).toBe(0);
      expect(field.omitBlankItems).toBe(true);
    }
  });

  // লোকেশন ট্র্যাকিং সুইচ শুধু অনুমতি থাকলে দেখা যায় কি না যাচাই করি।
  it("Staff form schema: shows the location tracking switch only with the tracking permission", () => {
    const find = (canSetLocationTracking?: boolean) =>
      StaffFormSchema({ canSetLocationTracking })
        .flatMap((section) => section.form)
        .find((field) => field.name === "location_tracking");

    expect(find(true)).toMatchObject({
      type: "switch",
      label: { labelText: "staff.location_tracking.label" },
      permission: true,
    });
    expect(find(false)).toMatchObject({ permission: false });
    expect(find()).toMatchObject({ permission: false });
  });

  // ডিউটির শুরু ও শেষ সময় শুধু ট্র্যাকিং অনুমতি থাকলে টাইম ইনপুট হিসেবে দেখা যায় কি না যাচাই করি।
  it("Staff form schema: shows the duty start and end time fields only with the tracking permission", () => {
    const fields = (canSetLocationTracking: boolean) =>
      StaffFormSchema({ canSetLocationTracking })
        .flatMap((section) => section.form)
        .filter((field) => field.name === "duty_start_time" || field.name === "duty_end_time");

    expect(fields(true)).toMatchObject([
      { type: "time", name: "duty_start_time", label: { labelText: "staff.duty_start_time.label" }, permission: true },
      { type: "time", name: "duty_end_time", label: { labelText: "staff.duty_end_time.label" }, permission: true },
    ]);
    expect(fields(false).map((field) => field.permission)).toEqual([false, false]);
  });
});

describe("Staff form validation: duty hours", () => {
  const base = { name: "Rakib Hasan", phone: "01711111111", gender: "male" };

  // নতুন স্টাফে ডিউটি সময় না দিলে ০৭:০০ থেকে ০০:০০ ধরা হয় কি না যাচাই করি।
  it("Staff form validation: fills duty hours 07:00 to 00:00 when none are given", () => {
    const parsed = StaffSchema.parse(base);

    expect(parsed.duty_start_time).toBe("07:00");
    expect(parsed.duty_end_time).toBe("00:00");
  });

  // ভুল সময় দিলে ডিউটি সময়ের ভুল বার্তা আসে কি না যাচাই করি।
  it("Staff form validation: rejects a duty time that is not HH:mm", () => {
    const result = StaffSchema.safeParse({ ...base, duty_start_time: "25:00", duty_end_time: "7pm" });

    expect(result.success).toBe(false);
    const messages = result.success ? [] : result.error.issues.map((issue) => `${issue.path.join(".")}:${issue.message}`);
    expect(messages).toEqual(
      expect.arrayContaining([
        "duty_start_time:staff.duty_hours.errors.invalid",
        "duty_end_time:staff.duty_hours.errors.invalid",
      ]),
    );
  });
});
