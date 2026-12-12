import { describe, expect, it } from "vitest";
import {
  CLIENT_IP_HEADER,
  FORWARD_SECRET_HEADER,
  visitorForwardHeaders,
  visitorIp,
} from "@/lib/auth/visitor-ip-forwarding";

describe("visitor IP forwarding", () => {
  // X-Real-IP থাকলে সেটাই, না থাকলে X-Forwarded-For এর শেষ ঠিকানা (নিকটতম প্রক্সির যোগ করা) নেওয়া হয় কিনা যাচাই; প্রথম ঠিকানা ভিজিটর বানাতে পারে।
  it("Visitor IP: prefers X-Real-IP and otherwise takes the last X-Forwarded-For entry", () => {
    expect(visitorIp(new Headers({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "1.1.1.1" }))).toBe("203.0.113.7");
    expect(visitorIp(new Headers({ "x-forwarded-for": "6.6.6.6, 203.0.113.9" }))).toBe("203.0.113.9");
    expect(visitorIp(new Headers())).toBeNull();
  });

  // গোপন কী থাকলে ভিজিটরের IP ও কী পাঠানো হয়; কী না থাকলে কিছুই পাঠানো হয় না।
  it("Visitor forward headers: sends the visitor IP with the secret, and nothing without a secret", () => {
    const headers = new Headers({ "x-real-ip": "203.0.113.7" });
    expect(visitorForwardHeaders(headers, "shared")).toEqual({
      [CLIENT_IP_HEADER]: "203.0.113.7",
      [FORWARD_SECRET_HEADER]: "shared",
    });
    expect(visitorForwardHeaders(headers, "")).toEqual({});
    expect(visitorForwardHeaders(headers, undefined)).toEqual({});
  });
});
