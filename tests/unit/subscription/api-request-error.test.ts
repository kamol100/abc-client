import { describe, expect, it } from "vitest";
import { apiRequestError } from "@/lib/api/api-request-error";
import { apiErrorText } from "@/lib/helper/helper";

describe("failed query error", () => {
  // ব্যর্থ GET অনুরোধের ত্রুটিতে API-র অনুবাদ key থাকে, তাই প্রিভিউ বক্সে "আগে বিল দিন" অনূদিত বার্তা দেখানো যায় কিনা যাচাই করি।
  it("Failed query: keeps the API's translation key so its reason is shown translated", () => {
    const error = apiRequestError({
      success: false,
      status: 422,
      error: { message: "Pay the subscription invoice first.", message_key: "subscription.change.errors.unpaid", params: {} },
    });
    const t = (key: string) => `t(${key})`;

    expect(error.message).toBe("Pay the subscription invoice first.");
    expect(apiErrorText(error, t, "subscription.change.preview_failed")).toBe("t(subscription.change.errors.unpaid)");
  });

  // key ছাড়া ত্রুটিতে আগের মতোই API-র বার্তা দেখায় কিনা যাচাই করি।
  it("Failed query: without a translation key the API message is shown as before", () => {
    const error = apiRequestError({ success: false, status: 500, error: { message: "Server error" } });

    expect(error.message_key).toBeUndefined();
    expect(apiErrorText(error, (key: string) => `t(${key})`, "common.request_failed")).toBe("t(Server error)");
  });
});
