import { describe, expect, it, vi } from "vitest";
import PaymentGatewayFormFieldSchema from "@/components/payment-gateways/payment-gateway-form-schema";
import { PaymentGatewayFormSchema } from "@/components/payment-gateways/payment-gateway-type";

// The form schema holds the logo field, which uploads through the API transport.
vi.mock("@/app/actions", () => ({ useFetch: vi.fn() }));

const providerValues = (platform: boolean): string[] => {
  const field = PaymentGatewayFormFieldSchema(platform).find((item) => "name" in item && item.name === "provider");
  const options = field && "options" in field && Array.isArray(field.options) ? field.options : [];
  return options.map((option) => String((option as { value: unknown }).value));
};

describe("PayStation in the payment gateway form", () => {
  // কেন: PayStation শুধু প্ল্যাটফর্মের বিল তোলার জন্য; অন্য কোম্পানির ফর্মে এটি দেখানো হয় না।
  it("Open the gateway form as a tenant: PayStation is not offered; as platform staff: it is", () => {
    expect(providerValues(false)).not.toContain("paystation");
    expect(providerValues(false)).toContain("bkash");
    expect(providerValues(true)).toContain("paystation");
  });

  // কেন: PayStation-এর জন্য মার্চেন্ট আইডি ও পাসওয়ার্ড ছাড়া গেটওয়ে সংরক্ষণ করা যায় না।
  it("Save a PayStation gateway without merchant ID and password: both are reported; with them: it is accepted", () => {
    const missing = PaymentGatewayFormSchema.safeParse({ name: "PayStation", provider: "paystation" });
    expect(missing.success).toBe(false);
    const paths = missing.success ? [] : missing.error.issues.map((issue) => issue.path.join("."));
    expect(paths).toEqual(expect.arrayContaining(["merchant_number", "password"]));

    const filled = PaymentGatewayFormSchema.safeParse({
      name: "PayStation",
      provider: "paystation",
      merchant_number: "104-1653730183",
      password: "secret",
    });
    expect(filled.success).toBe(true);
  });
});
