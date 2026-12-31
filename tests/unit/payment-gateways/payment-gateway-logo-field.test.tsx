import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PaymentGatewayFormFieldSchema from "@/components/payment-gateways/payment-gateway-form-schema";
import { PaymentGatewayLogoField } from "@/components/payment-gateways/payment-gateway-logo-field";
import {
  PAYMENT_GATEWAY_LOGO_MAX_BYTES,
  paymentGatewayLogoFileError,
} from "@/components/payment-gateways/payment-gateway-type";

const mutation = vi.hoisted(() => ({
  options: null as null | { url: string; method: string; onSuccess?: (data: { logo: string }) => void },
  mutate: vi.fn<(body: FormData) => void>(),
  isPending: false,
}));
const copyTextToClipboard = vi.hoisted(() => vi.fn<(value: string) => Promise<boolean>>());
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@/hooks/use-api-mutation", () => ({
  default: (options: { url: string; method: string; onSuccess?: (data: { logo: string }) => void }) => {
    mutation.options = options;
    return { mutate: mutation.mutate, isPending: mutation.isPending };
  },
}));

vi.mock("@/lib/helper/helper", async (original) => ({
  ...(await original<typeof import("@/lib/helper/helper")>()),
  copyTextToClipboard,
}));

vi.mock("react-toastify", () => ({ toast }));

const PATH = "/uploads/files/payment-gateway/0f8fad5b-d9cb-469f-a165-70867728950e.png";
const API = "https://api.example.test";

let formValues: () => Record<string, unknown> = () => ({});

function Harness({ logo, children }: { logo: string | null; children: ReactNode }) {
  const form = useForm({ defaultValues: { logo } });
  formValues = form.getValues;
  return <FormProvider {...form}>{children}</FormProvider>;
}

const renderField = (logo: string | null = null) =>
  render(
    <Harness logo={logo}>
      <PaymentGatewayLogoField name="logo" />
    </Harness>,
  );

const png = (size = 10) => {
  const file = new File(["x"], "logo.png", { type: "image/png" });
  Object.defineProperty(file, "size", { value: size });
  return file;
};

describe("Payment gateway logo field", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_API", API);
    mutation.options = null;
    mutation.mutate.mockReset();
    mutation.isPending = false;
    copyTextToClipboard.mockReset();
    toast.success.mockReset();
    toast.error.mockReset();
  });

  // কেন: গেটওয়ে ফর্মে লোগো ফিল্ড আছে এবং সম্পাদনার সময় রেকর্ডের logo মান থেকে ভরা হয়।
  it("Open the gateway form: it has a logo field that is filled from the gateway's logo", () => {
    const field = PaymentGatewayFormFieldSchema().find((item) => "name" in item && item.name === "logo");

    expect(field).toMatchObject({ type: "custom", sourceKeys: ["logo"] });
  });

  // কেন: লোগো না থাকলে লিংক নেই, তাই কপি বোতাম বন্ধ থাকে এবং আপলোডের জায়গা দেখা যায়।
  it("Gateway without a logo: the upload button is shown and the link cannot be copied", () => {
    renderField();

    expect(screen.getByRole("button", { name: "payment_gateway.logo.choose" })).toBeEnabled();
    expect(screen.getByTestId("payment-gateway-logo-link-box")).toHaveTextContent("payment_gateway.logo.link_empty");
    expect(screen.getByTestId("payment-gateway-logo-copy")).toBeDisabled();
    expect(screen.queryByTestId("payment-gateway-logo-link")).toBeNull();
  });

  // কেন: ফাইল বাছলে সেটি /payment-gateways/logo-তে যায় এবং ফেরত আসা পাথ ফর্মে বসে, লিংক ও ছবি দেখা যায়।
  it("Choose a picture: it is uploaded, the form keeps its path and the public link is shown", async () => {
    renderField();

    await userEvent.upload(screen.getByTestId("payment-gateway-logo-input"), png());

    expect(mutation.options).toMatchObject({ url: "/payment-gateways/logo", method: "POST" });
    expect(mutation.mutate).toHaveBeenCalledTimes(1);
    expect((mutation.mutate.mock.calls[0][0].get("logo") as File).name).toBe("logo.png");

    mutation.options?.onSuccess?.({ logo: PATH });

    await waitFor(() => expect(screen.getByTestId("payment-gateway-logo-link")).toHaveTextContent(`${API}${PATH}`));
    expect(screen.getByTestId("payment-gateway-logo-image")).toHaveAttribute("src", `${API}${PATH}`);
    expect(formValues().logo).toBe(PATH);
  });

  // কেন: কপি বোতাম প্রোভাইডারকে দেওয়ার পূর্ণ লিংকটি ক্লিপবোর্ডে দেয় এবং ব্যবহারকারীকে জানায়।
  it("Copy the logo link: the full public address goes to the clipboard and a confirmation is shown", async () => {
    copyTextToClipboard.mockResolvedValue(true);
    renderField(PATH);

    await userEvent.click(screen.getByTestId("payment-gateway-logo-copy"));

    expect(copyTextToClipboard).toHaveBeenCalledWith(`${API}${PATH}`);
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("payment_gateway.logo.link_copied"));
  });

  // কেন: লোগো সরালে ফর্মের মান খালি হয়, সংরক্ষণে গেটওয়ে থেকে লোগো উঠে যায়।
  it("Remove the logo: the form value is cleared and the upload button comes back", async () => {
    renderField(PATH);

    await userEvent.click(screen.getByRole("button", { name: "payment_gateway.logo.remove" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "payment_gateway.logo.choose" })).toBeInTheDocument());
    expect(formValues().logo).toBe("");
    expect(screen.getByTestId("payment-gateway-logo-copy")).toBeDisabled();
  });

  // কেন: ভুল ধরনের বা বড় ফাইল সার্ভারে পাঠানোর আগেই আটকে কারণ জানানো হয়।
  it("Choose a file that is not JPG, PNG or WebP, or is over 1 MB: nothing is uploaded and the reason is shown", async () => {
    renderField();

    await userEvent.upload(screen.getByTestId("payment-gateway-logo-input"), png(PAYMENT_GATEWAY_LOGO_MAX_BYTES + 1));

    expect(mutation.mutate).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith("payment_gateway.logo.too_large");
    expect(paymentGatewayLogoFileError({ type: "image/svg+xml", size: 10 })).toBe("invalid_type");
    expect(paymentGatewayLogoFileError({ type: "image/webp", size: PAYMENT_GATEWAY_LOGO_MAX_BYTES })).toBeNull();
  });
});
