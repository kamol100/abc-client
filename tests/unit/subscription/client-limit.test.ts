import { describe, expect, it } from "vitest";
import { clientLimitMessage, clientLimitNotice, onClientLimit, reportClientLimit } from "@/lib/subscription/client-limit";

const refusal = {
  success: false,
  code: "client_limit_reached",
  message: "Your plan allows 500 clients.",
  message_key: "subscription.limit.reached",
  params: { plan: "Basic", clients: 500, limit: 500, next_limit: 1000, next_price: 1500 },
};

describe("client limit refusal", () => {
  // সার্ভিসের উত্তর আর এক্সেপশনের উত্তর — দুই রূপেই সীমার প্রত্যাখ্যান চেনা যায় কিনা যাচাই করি।
  it("Client limit: reads the refusal from a service result and from the error envelope", () => {
    expect(clientLimitNotice(refusal)).toEqual({
      messageKey: "subscription.limit.reached",
      message: "Your plan allows 500 clients.",
      params: refusal.params,
    });
    expect(clientLimitNotice({ success: false, error: { ...refusal, success: undefined } })?.messageKey).toBe(
      "subscription.limit.reached",
    );
    expect(clientLimitNotice({ success: false, message: "Other" })).toBeNull();
  });

  // ডায়ালগ শুনলে সীমার প্রত্যাখ্যান তার কাছে যায় (টোস্ট নয়), না শুনলে টোস্টই থাকে কিনা যাচাই করি।
  it("Client limit: hands the refusal to the dialog only while one is listening", () => {
    expect(reportClientLimit(refusal)).toBe(false);

    const seen: string[] = [];
    const stop = onClientLimit((notice) => seen.push(notice.messageKey));
    expect(reportClientLimit(refusal)).toBe(true);
    expect(reportClientLimit({ message: "Other" })).toBe(false);
    stop();

    expect(seen).toEqual(["subscription.limit.reached"]);
    expect(reportClientLimit(refusal)).toBe(false);
  });

  // সংখ্যাগুলো হাজারের কমা সহ দেখায়, আর পরের স্ল্যাবে সীমা না থাকলে ফাঁকা সংখ্যার বদলে "সীমা নেই" বাক্য ব্যবহার হয় কিনা যাচাই করি।
  it("Client limit: writes the numbers for reading and uses the no-limit sentence when the next slab is open", () => {
    const notice = clientLimitNotice({ ...refusal, params: { ...refusal.params, clients: 1500, limit: 1500, next_limit: 3000, next_price: 12500 } });
    const open = clientLimitNotice({ ...refusal, params: { ...refusal.params, next_limit: null } });

    expect(notice && clientLimitMessage(notice)).toEqual({
      key: "subscription.limit.reached",
      values: { plan: "Basic", clients: "1,500", limit: "1,500", next_limit: "3,000", next_price: "12,500" },
    });
    expect(open && clientLimitMessage(open).key).toBe("subscription.limit.reached_open");
  });
});
