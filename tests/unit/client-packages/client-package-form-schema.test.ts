import { describe, expect, it } from "vitest";
import { ClientPackageFormFieldSchema } from "@/components/client-packages/client-package-form-schema";

describe("ClientPackageFormFieldSchema", () => {
  // প্যাকেজের তথ্য যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «leaves every field editable by default»।
  it("Package form schema: leaves every field editable by default", () => {
    const fields = ClientPackageFormFieldSchema();

    expect(fields.find((field) => field.type === "number")?.name).toBe("price");
    expect(fields.every((field) => !field.disabled)).toBe(true);
  });

  // প্যাকেজের তথ্য যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «disables every field except price for a locked client package»।
  it("Package form schema: disables every field except price for a locked client package", () => {
    const fields = ClientPackageFormFieldSchema({ lockExceptPrice: true });
    const price = fields.find((field) => field.name === "price");
    const locked = fields.filter((field) => field.name !== "price");

    expect(price?.disabled).toBeFalsy();
    expect(locked.every((field) => field.disabled)).toBe(true);
  });
});
