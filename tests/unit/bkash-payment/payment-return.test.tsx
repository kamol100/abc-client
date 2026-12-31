import { StrictMode, type ReactNode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { confirmOnce, usePaymentReturn } from "@/components/bkash-payment/use-payment-return";

const strict = ({ children }: { children: ReactNode }) => <StrictMode>{children}</StrictMode>;

describe("Confirming a payment when the payer returns from the gateway", () => {
  // কেন: ডেভেলপমেন্টে React পাতা দুইবার মাউন্ট করে; তবুও পেমেন্ট একবারই নিশ্চিত হবে এবং "নিশ্চিত করা হচ্ছে" বার্তা শেষ হবে।
  it("Return from the gateway while React mounts the page twice: the payment is confirmed once, success is reported once, and confirming ends", async () => {
    const confirm = vi.fn(async () => ({ message: "OK" }));
    const onSuccess = vi.fn();
    const onError = vi.fn();

    const { result } = renderHook(
      () => usePaymentReturn({ confirmKey: "test:strict-paid", confirm, onSuccess, onError }),
      { wrapper: strict },
    );

    expect(result.current).toBe(true);
    await waitFor(() => expect(result.current).toBe(false));

    expect(confirm).toHaveBeenCalledTimes(1);
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(onSuccess).toHaveBeenCalledWith({ message: "OK" });
    expect(onError).not.toHaveBeenCalled();
  });

  // কেন: পেমেন্ট না হলে ব্যর্থতা একবার জানানো হবে, আর পাতা আবার খুললে নতুন করে চেষ্টা করা যাবে।
  it("Return without having paid: the failure is reported once, confirming ends, and a later return asks again", async () => {
    const refusal = { success: false, message: "Payment is still pending." };
    const confirm = vi.fn(async () => {
      throw refusal;
    });
    const onSuccess = vi.fn();
    const onError = vi.fn();

    const first = renderHook(
      () => usePaymentReturn({ confirmKey: "test:not-paid", confirm, onSuccess, onError }),
      { wrapper: strict },
    );
    await waitFor(() => expect(first.result.current).toBe(false));

    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(refusal);
    expect(onSuccess).not.toHaveBeenCalled();
    first.unmount();

    const second = renderHook(() => usePaymentReturn({ confirmKey: "test:not-paid", confirm, onSuccess, onError }));
    await waitFor(() => expect(second.result.current).toBe(false));
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  // কেন: ফেরত আসার লিংক না থাকলে কোনো কল হবে না।
  it("Open the page without a returned payment: nothing is confirmed", async () => {
    const confirm = vi.fn(async () => "x");
    const { result } = renderHook(() =>
      usePaymentReturn({ confirmKey: null, confirm, onSuccess: vi.fn(), onError: vi.fn() }),
    );

    await act(async () => {});
    expect(result.current).toBe(false);
    expect(confirm).not.toHaveBeenCalled();
  });

  // কেন: একই পেমেন্টের জন্য একসাথে দুইবার চাইলে একটি কলই যাবে।
  it("Ask to confirm the same payment twice at once: one call is made and both get its answer", async () => {
    const run = vi.fn(async () => 7);
    const [a, b] = await Promise.all([confirmOnce("test:shared", run), confirmOnce("test:shared", run)]);

    expect(run).toHaveBeenCalledTimes(1);
    expect([a, b]).toEqual([7, 7]);
  });
});
