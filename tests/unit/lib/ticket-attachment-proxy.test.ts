import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ token: "token-1" as string | null }));
vi.mock("@/auth/auth", () => ({ auth: async () => (session.token ? { token: session.token } : null) }));

import { proxyTicketAttachment, proxyTicketReply } from "@/lib/tickets/ticket-attachment-proxy";

function replyRequest(headers: Record<string, string> = {}): Request {
    const form = new FormData();
    form.append("message", "hi");
    const request = new Request("http://vp.isp.test/api/ticket-replies/staff/abc", { method: "POST", body: form });
    const merged = new Headers(request.headers);
    Object.entries({ origin: "http://vp.isp.test", host: "vp.isp.test", "x-requested-with": "XMLHttpRequest", ...headers })
        .forEach(([key, value]) => merged.set(key, value));
    return new Request(request, { headers: merged });
}

describe("ticket attachment proxy", () => {
    beforeEach(() => {
        session.token = "token-1";
        process.env.NEXTAPI_URL = "http://api.isp.test";
        vi.unstubAllGlobals();
    });

    // স্টাফের উত্তর স্টাফ API-তে, টোকেনসহ পাঠানো হয় কি না দেখি।
    it("Ticket reply proxy: forward a staff reply to the staff ticket API with the session token", async () => {
        const fetchMock = vi.fn(async () => Response.json({ success: true }));
        vi.stubGlobal("fetch", fetchMock);

        const response = await proxyTicketReply(replyRequest(), "staff", "abc");

        expect(response.status).toBe(200);
        const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
        expect(url).toBe("http://api.isp.test/api/v1/tickets/abc/messages");
        expect((init.headers as Record<string, string>).Authorization).toBe("Bearer token-1");
    });

    // অন্য সাইট থেকে আসা, অজানা scope বা লগইন ছাড়া অনুরোধ API-তে যায় না।
    it("Ticket reply proxy: refuse another site, an unknown scope and a missing session", async () => {
        const fetchMock = vi.fn();
        vi.stubGlobal("fetch", fetchMock);

        expect((await proxyTicketReply(replyRequest({ origin: "http://evil.test" }), "staff", "abc")).status).toBe(403);
        expect((await proxyTicketReply(replyRequest(), "admin", "abc")).status).toBe(404);
        session.token = null;
        expect((await proxyTicketReply(replyRequest(), "client", "abc")).status).toBe(401);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    // গ্রাহকের ছবি গ্রাহকের API থেকে, স্টাফের ছবি স্টাফ API থেকে আনা হয়।
    it("Ticket image proxy: read a client image from the client API and a staff image from the staff API", async () => {
        const fetchMock = vi.fn(async () => new Response("img", { headers: { "Content-Type": "image/jpeg" } }));
        vi.stubGlobal("fetch", fetchMock);

        await proxyTicketAttachment("client", "a1b2c3d4-0000-4000-8000-000000000001");
        await proxyTicketAttachment("staff", "a1b2c3d4-0000-4000-8000-000000000002");
        expect((await proxyTicketAttachment("other", "a1b2c3d4-0000-4000-8000-000000000003")).status).toBe(404);

        expect(fetchMock.mock.calls.map((call) => (call as unknown as [string])[0])).toEqual([
            "http://api.isp.test/api/v1/client-ticket-attachments/a1b2c3d4-0000-4000-8000-000000000001",
            "http://api.isp.test/api/v1/ticket-attachments/a1b2c3d4-0000-4000-8000-000000000002",
        ]);
    });
});
