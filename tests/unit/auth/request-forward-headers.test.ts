import { afterEach, describe, expect, it, vi } from "vitest";

const headersMock = vi.fn();
vi.mock("next/headers", () => ({ headers: () => headersMock() }));
const authMock = vi.fn();
vi.mock("@/auth/auth", () => ({ auth: () => authMock() }));

const { requestForwardHeaders } = await import("@/lib/auth/request-forward-headers");
const { useFetch } = await import("@/app/actions");

describe("request forward headers", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
        headersMock.mockReset();
        authMock.mockReset();
    });

    // ব্রাউজারের রিকোয়েস্ট থেকে ভিজিটরের আইপি গোপন কী সহ নেওয়া হয় কিনা যাচাই
    it("Request forward headers: reads the visitor IP from the incoming request", async () => {
        vi.stubEnv("LOGIN_FORWARD_SECRET", "shared");
        headersMock.mockResolvedValue(new Headers({ "x-forwarded-for": "6.6.6.6, 203.0.113.9" }));

        expect(await requestForwardHeaders()).toEqual({
            "X-Login-Client-Ip": "203.0.113.9",
            "X-Login-Forward-Secret": "shared",
        });
    });

    // রিকোয়েস্টের বাইরে ডাকা হলে কিছুই পাঠানো হয় না কিনা যাচাই
    it("Request forward headers: sends nothing outside a request", async () => {
        vi.stubEnv("LOGIN_FORWARD_SECRET", "shared");
        headersMock.mockRejectedValue(new Error("headers was called outside a request scope"));

        expect(await requestForwardHeaders()).toEqual({});
    });

    // সার্ভার অ্যাকশন থেকে করা পরিবর্তনে ভিজিটরের আইপি API-তে যায় কিনা যাচাই
    it("Server action fetch: sends the visitor IP with every API call", async () => {
        vi.stubEnv("LOGIN_FORWARD_SECRET", "shared");
        vi.stubEnv("NEXTAPI_URL", "https://api.example.test");
        headersMock.mockResolvedValue(new Headers({ "x-real-ip": "203.0.113.7" }));
        authMock.mockResolvedValue({ token: "test-token" });
        const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true }), { status: 200 }));
        vi.stubGlobal("fetch", fetchMock);

        await useFetch({ url: "/vendors", method: "POST", data: { name: "Fiber" } });

        const [, init] = fetchMock.mock.calls[0];
        expect(init.headers["X-Login-Client-Ip"]).toBe("203.0.113.7");
        expect(init.headers.Authorization).toBe("Bearer test-token");
    });
});
