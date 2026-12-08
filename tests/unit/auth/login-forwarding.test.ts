import { describe, expect, it } from "vitest";
import {
  LOGIN_CLIENT_IP_HEADER,
  LOGIN_FORWARD_SECRET_HEADER,
  loginForwardHeaders,
  visitorIp,
} from "@/lib/auth/login-forwarding";

describe("login forwarding", () => {
  // X-Real-IP থাকলে সেটাই, না থাকলে X-Forwarded-For এর শেষ ঠিকানা (নিকটতম প্রক্সির যোগ করা) নেওয়া হয় কিনা যাচাই; প্রথম ঠিকানা ভিজিটর বানাতে পারে।
  it("Visitor IP: prefers X-Real-IP and otherwise takes the last X-Forwarded-For entry", () => {
    expect(visitorIp(new Headers({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "1.1.1.1" }))).toBe("203.0.113.7");
    expect(visitorIp(new Headers({ "x-forwarded-for": "6.6.6.6, 203.0.113.9" }))).toBe("203.0.113.9");
    expect(visitorIp(new Headers())).toBeNull();
  });

  // গোপন কী থাকলে ভিজিটরের IP ও কী পাঠানো হয়; কী না থাকলে কিছুই পাঠানো হয় না।
  it("Login forward headers: sends the visitor IP with the secret, and nothing without a secret", () => {
    const headers = new Headers({ "x-real-ip": "203.0.113.7" });
    expect(loginForwardHeaders(headers, "shared")).toEqual({
      [LOGIN_CLIENT_IP_HEADER]: "203.0.113.7",
      [LOGIN_FORWARD_SECRET_HEADER]: "shared",
    });
    expect(loginForwardHeaders(headers, "")).toEqual({});
    expect(loginForwardHeaders(headers, undefined)).toEqual({});
  });
});
