import { describe, expect, it } from "vitest";
import { PackageFormFieldSchema } from "@/components/packages/package-form-schema";

describe("PackageFormFieldSchema", () => {
  // প্যাকেজের তথ্য যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «leaves every field editable by default»।
  it("Package form schema: leaves every field editable by default", () => {
    const fields = PackageFormFieldSchema();

    expect(fields.find((field) => field.type === "number")?.name).toBe("price");
    expect(fields.every((field) => !field.disabled)).toBe(true);
  });

  // প্যাকেজের তথ্য যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «disables every field except price for a locked client package»।
  it("Package form schema: disables every field except price for a locked client package", () => {
    const fields = PackageFormFieldSchema({ lockExceptPrice: true });
    const price = fields.find((field) => field.name === "price");
    const locked = fields.filter((field) => field.name !== "price");

    expect(price?.disabled).toBeFalsy();
    expect(locked.every((field) => field.disabled)).toBe(true);
  });

  // রিসেলার ইউজার শুধু নিজের বিক্রয় মূল্য বদলাতে পারে, কোম্পানির buying_price নয়, তা যাচাই করি। প্রত্যাশা: «edits only the selling price for a locked reseller package»।
  it("Package form schema: edits only the selling price for a locked reseller package", () => {
    const fields = PackageFormFieldSchema({
      packageType: "reseller",
      lockExceptPrice: true,
    });
    const price = fields.find((field) => field.name === "price");
    const locked = fields.filter((field) => field.name !== "price");

    expect(price?.disabled).toBeFalsy();
    expect(fields.some((field) => field.name === "buying_price")).toBe(false);
    expect(locked.every((field) => field.disabled)).toBe(true);
  });

  // কোম্পানি ইউজার রিসেলার প্যাকেজে buying_price এডিট করতে পারে কিনা যাচাই করি। প্রত্যাশা: «keeps buying_price editable for the company on a reseller package»।
  it("Package form schema: keeps buying_price editable for the company on a reseller package", () => {
    const fields = PackageFormFieldSchema({ packageType: "reseller" });

    expect(fields.find((field) => field.type === "number")?.name).toBe("buying_price");
    expect(fields.every((field) => !field.disabled)).toBe(true);
  });
});
