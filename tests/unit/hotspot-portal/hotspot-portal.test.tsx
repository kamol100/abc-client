import type { ReactElement, ReactNode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CellContext } from "@tanstack/react-table";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isPublicPathname } from "@/lib/auth/public-routes";
import { BkashPaymentRowSchema } from "@/components/bkash-payments/bkash-payment-type";
import * as portalApi from "@/components/hotspot-portal/hotspot-portal-api";
import HotspotPortalView from "@/components/hotspot-portal/hotspot-portal-view";
import {
    HotspotBuyFormSchema,
    HotspotCodeFormSchema,
    buildReturnUrl,
    readHandOff,
    safeHttpUrl,
    type HotspotPortalVoucher,
    type HotspotPortalZone,
} from "@/components/hotspot-portal/hotspot-portal-type";
import { HotspotZoneColumns } from "@/components/hotspot-zones/hotspot-zone-column";
import HotspotZoneLoginPageDialog from "@/components/hotspot-zones/hotspot-zone-login-page-dialog";
import type { HotspotZoneRow } from "@/components/hotspot-zones/hotspot-zone-type";

const page = vi.hoisted(() => ({ search: "" }));
const api = vi.hoisted(() => ({
    answers: {} as Record<string, unknown>,
    queries: [] as Array<{ url: string; params?: Record<string, unknown>; enabled?: boolean }>,
}));
const rowActions = vi.hoisted(() => ({ last: [] as Array<{ key: string; visible?: boolean }> }));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string, values?: Record<string, unknown>) =>
            values && Object.keys(values).length > 0 ? `${key}:${JSON.stringify(values)}` : key,
        i18n: { language: "en" },
    }),
}));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(page.search) }));
vi.mock("@/context/app-provider", () => ({ usePermissions: () => ({ hasPermission: () => true }) }));
vi.mock("@/hooks/use-api-query", () => ({
    default: (options: { url: string; params?: Record<string, unknown>; enabled?: boolean }) => {
        api.queries.push(options);
        const answer = options.enabled === false ? undefined : api.answers[options.url];
        return { data: answer === undefined ? undefined : { data: answer }, isLoading: answer === undefined, isError: false };
    },
}));
vi.mock("@/hooks/use-api-mutation", () => ({ default: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }) }));
vi.mock("react-toastify", () => ({ toast: { warning: vi.fn(), success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/data-table/row-actions/row-actions", () => ({
    RowActions: ({ actions }: { actions: Array<{ key: string; visible?: boolean }> }) => {
        rowActions.last = actions;
        return null;
    },
}));
vi.mock("@/components/data-table/row-actions/delete-row-action", () => ({ deleteRowAction: () => ({ key: "delete" }) }));
vi.mock("@/components/hotspot-zones/hotspot-zone-form", () => ({ default: () => null }));
vi.mock("@/components/my-dialog", () => ({ MyDialog: ({ children }: { children?: ReactNode }) => <div>{children}</div> }));

const ZONE: HotspotPortalZone = {
    id: "zone-uuid",
    name: "City Hostel",
    title: "City Hostel WiFi",
    wifi_name: "City Hostel WiFi",
    help_phone: "01700000000",
    company: "CP Net",
    running: true,
    online_sale: true,
    sms_code: true,
    packages: [
        { id: "pack-hour", name: "1 hour", download_mbps: 5, validity_value: 1, validity_unit: "hours", data_limit_gb: null, devices: 1, price: 10 },
        { id: "pack-day", name: "1 day", download_mbps: 5, validity_value: 1, validity_unit: "days", data_limit_gb: 2, devices: 1, price: 20 },
    ],
};

const VOUCHER: HotspotPortalVoucher = { code: "CH-482135", status: "unused", on_router: true, ends_at: null, package: "1 day" };
const HAND_OFF = "login=http%3A%2F%2F10.30.0.1%2Flogin&orig=http%3A%2F%2Fexample.com%2F&mac=d4%3A6a%3A00%3A00%3A00%3A91&ip=10.30.0.37";

function renderCell<Row>(columns: Array<{ id?: string; accessorKey?: unknown; cell?: unknown }>, columnId: string, row: Row) {
    const column = columns.find((item) => (item.accessorKey ?? item.id) === columnId);
    if (!column || typeof column.cell !== "function") throw new Error(`missing column ${columnId}`);

    return render(column.cell({ row: { original: row } } as unknown as CellContext<Row, unknown>) as ReactElement);
}

beforeEach(() => {
    page.search = "";
    api.answers = {};
    api.queries = [];
    rowActions.last = [];
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe("hotspot login page values", () => {
    // লগইন পেজ সবার জন্য খোলা, কিন্তু স্টাফের হটস্পট পেজগুলো নয়, তা যাচাই করি।
    it("Routes: the zone login page needs no sign-in, the staff hotspot pages do", () => {
        expect(isPublicPathname("/hotspot/zone-uuid")).toBe(true);
        expect(isPublicPathname("/hotspot-zones")).toBe(false);
        expect(isPublicPathname("/hotspot-sessions")).toBe(false);
    });

    // রাউটারের লগইন ঠিকানা কেবল http বা https হলে গ্রহণ করা হয় কি না যাচাই করি।
    it("Router address: accepts http and https, and refuses a script or a broken address", () => {
        expect(safeHttpUrl("http://10.30.0.1/login")).toBe("http://10.30.0.1/login");
        expect(safeHttpUrl("https://wifi.test/x")).toBe("https://wifi.test/x");
        expect(safeHttpUrl("javascript:alert(1)")).toBeNull();
        expect(safeHttpUrl("not an address")).toBeNull();
        expect(safeHttpUrl(null)).toBeNull();
    });

    // রাউটার যা পাঠায় তা থেকে লগইন ঠিকানা, ডিভাইস ও আইপি ঠিকভাবে পড়া হয় কি না যাচাই করি।
    it("Hand-over from the router: reads the login address, the device and the IP, and drops what is not valid", () => {
        expect(readHandOff(new URLSearchParams(HAND_OFF))).toEqual({
            login: "http://10.30.0.1/login",
            orig: "http://example.com/",
            mac: "D4:6A:00:00:00:91",
            ip: "10.30.0.37",
        });
        expect(readHandOff(new URLSearchParams("login=javascript:alert(1)&mac=nope"))).toEqual({ login: null, orig: null, mac: null, ip: null });
    });

    // বিকাশ থেকে ফেরার ঠিকানায় রাউটারের তথ্য রাখা হয় কি না যাচাই করি।
    it("Return address for bKash: this zone's page with the router's hand-over kept", () => {
        const url = new URL(buildReturnUrl("https://wifi.test", "zone-uuid", readHandOff(new URLSearchParams(HAND_OFF))));

        expect(url.origin + url.pathname).toBe("https://wifi.test/hotspot/zone-uuid");
        expect(url.searchParams.get("login")).toBe("http://10.30.0.1/login");
        expect(url.searchParams.get("mac")).toBe("D4:6A:00:00:00:91");
        expect(buildReturnUrl("https://wifi.test", "zone-uuid", { login: null, orig: null, mac: null, ip: null })).toBe("https://wifi.test/hotspot/zone-uuid");
    });

    // কোড ও মোবাইল নম্বরের ফর্মের নিয়ম ঠিক আছে কি না যাচাই করি।
    it("Forms: a code is required, and the mobile number has 11 digits starting with 01", () => {
        expect(HotspotCodeFormSchema.safeParse({ code: "  " }).success).toBe(false);
        expect(HotspotCodeFormSchema.parse({ code: " ch-482135 " })).toEqual({ code: "ch-482135" });
        expect(HotspotBuyFormSchema.safeParse({ phone: "01712345678" }).success).toBe(true);
        for (const phone of ["", "0171234", "02123456789", "017123456789"]) {
            expect(HotspotBuyFormSchema.safeParse({ phone }).success).toBe(false);
        }
    });

    // বিকাশ পেমেন্ট তালিকা হটস্পট ভাউচারের পেমেন্ট পড়তে পারে কি না যাচাই করি।
    it("bKash payments list: knows a payment for a hotspot voucher", () => {
        expect(BkashPaymentRowSchema.shape.purpose.safeParse("hotspot_voucher").success).toBe(true);
    });
});

describe("hotspot login page requests", () => {
    const answer = (status: number, body: unknown) =>
        vi.fn().mockResolvedValue({ ok: status >= 200 && status < 300, json: async () => body });

    // কোড যাচাইয়ের অনুরোধে সাইটের নাম ও কোড পাঠানো হয় কি না যাচাই করি।
    it("Check a code: sends the site and the code, and gives the voucher back", async () => {
        const fetchMock = answer(200, { success: true, data: VOUCHER });
        vi.stubGlobal("fetch", fetchMock);

        expect(await portalApi.checkHotspotCode("zone-uuid", "CH-482135")).toEqual({ ok: true, data: VOUCHER });
        const [url, init] = fetchMock.mock.calls[0];
        expect(String(url)).toContain("/api/v1/public/hotspot/zone-uuid/code");
        expect(JSON.parse(init.body)).toEqual({ host: window.location.hostname, code: "CH-482135" });
    });

    // API ভুল জানালে তার প্রথম বার্তাটি দেখানোর জন্য ফেরত আসে কি না যাচাই করি।
    it("Refused code: gives the API's own reason, and nothing when the request itself failed", async () => {
        vi.stubGlobal("fetch", answer(422, { success: false, errors: { code: ["This code is used up. Buy a new one to continue."] } }));
        expect(await portalApi.checkHotspotCode("zone-uuid", "CH-1")).toEqual({ ok: false, message: "This code is used up. Buy a new one to continue." });

        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
        expect(await portalApi.checkHotspotCode("zone-uuid", "CH-1")).toEqual({ ok: false, message: null });
    });

    // বিকাশ থেকে ফিরে একই পেমেন্টের জন্য একবারই অনুরোধ যায় কি না যাচাই করি।
    it("Back from bKash: completes one payment once, however often it is asked", async () => {
        const fetchMock = answer(200, { success: true, data: { status: "recorded", voucher: VOUCHER } });
        vi.stubGlobal("fetch", fetchMock);

        const [first, second] = await Promise.all([portalApi.completeHotspotPayment("PAY-ONCE"), portalApi.completeHotspotPayment("PAY-ONCE")]);

        expect(first).toEqual({ ok: true, data: { status: "recorded", voucher: VOUCHER } });
        expect(second).toBe(first);
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    // রাউটারে লগইনের ফর্মে কোড, ফাঁকা পাসওয়ার্ড ও গন্তব্য পাঠানো হয় কি না যাচাই করি।
    it("Log in on the router: posts the code as the user name, with no password, to the router's address", () => {
        const submit = vi.spyOn(HTMLFormElement.prototype, "submit").mockImplementation(() => {});

        portalApi.loginOnRouter("http://10.30.0.1/login", "CH-482135", "http://example.com/");

        const form = submit.mock.instances[0] as unknown as HTMLFormElement;
        expect(form.method).toBe("post");
        expect(form.action).toBe("http://10.30.0.1/login");
        expect(Object.fromEntries(new FormData(form))).toEqual({ username: "CH-482135", password: "", dst: "http://example.com/" });
    });
});

describe("hotspot login page", () => {
    // পেজে জোনের নাম, কোডের ঘর, প্যাকেজ ও সাহায্যের নম্বর দেখায় কি না যাচাই করি।
    it("Zone that sells online: shows the title, the code box, the packages with their prices and the help number", () => {
        render(<HotspotPortalView zone={ZONE} />);

        expect(screen.getByRole("heading", { name: "City Hostel WiFi" })).toBeInTheDocument();
        expect(screen.getByText("CP Net")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "hotspot.portal.code.connect" })).toBeInTheDocument();
        expect(screen.getAllByRole("radio")).toHaveLength(2);
        expect(screen.getByRole("radio", { name: /1 hour/ })).toHaveAttribute("aria-checked", "true");
        expect(screen.getByText('hotspot.voucher.card.price:{"price":"20"}')).toBeInTheDocument();
        expect(screen.getByText('hotspot.voucher.card.help:{"phone":"01700000000"}')).toBeInTheDocument();
    });

    // অনলাইন বিক্রি বন্ধ থাকলে কেবল কোডের ঘর থাকে কি না যাচাই করি।
    it("Zone that does not sell online: shows the code box only", () => {
        render(<HotspotPortalView zone={{ ...ZONE, online_sale: false, packages: [] }} />);

        expect(screen.getByRole("button", { name: "hotspot.portal.code.connect" })).toBeInTheDocument();
        expect(screen.queryByRole("radiogroup")).toBeNull();
    });

    // জোন বন্ধ থাকলে তা জানানো হয় কি না যাচাই করি।
    it("Zone switched off: says codes do not work for now", () => {
        render(<HotspotPortalView zone={{ ...ZONE, running: false, online_sale: false, packages: [] }} />);

        expect(screen.getByText("hotspot.portal.switched_off")).toBeInTheDocument();
    });

    // ঠিক কোড দিলে তা রাউটারে পাঠানো হয় কি না যাচাই করি।
    it("Right code on the zone's Wi-Fi: hands the code to the router", async () => {
        page.search = HAND_OFF;
        vi.spyOn(portalApi, "checkHotspotCode").mockResolvedValue({ ok: true, data: VOUCHER });
        const login = vi.spyOn(portalApi, "loginOnRouter").mockImplementation(() => {});
        render(<HotspotPortalView zone={ZONE} />);

        await userEvent.type(screen.getByPlaceholderText("hotspot.portal.code.placeholder"), "ch-482135");
        await userEvent.click(screen.getByRole("button", { name: "hotspot.portal.code.connect" }));

        await waitFor(() => expect(login).toHaveBeenCalledWith("http://10.30.0.1/login", "CH-482135", "http://example.com/"));
        expect(portalApi.checkHotspotCode).toHaveBeenCalledWith("zone-uuid", "ch-482135");
    });

    // ওয়াই-ফাইয়ের বাইরে থেকে খুললে কোড ঠিক আছে জানানো হয়, রাউটারে পাঠানো হয় না, তা যাচাই করি।
    it("Right code away from the Wi-Fi: says the code is right and sends nothing to a router", async () => {
        vi.spyOn(portalApi, "checkHotspotCode").mockResolvedValue({ ok: true, data: VOUCHER });
        const login = vi.spyOn(portalApi, "loginOnRouter").mockImplementation(() => {});
        render(<HotspotPortalView zone={ZONE} />);

        await userEvent.type(screen.getByPlaceholderText("hotspot.portal.code.placeholder"), "CH-482135");
        await userEvent.click(screen.getByRole("button", { name: "hotspot.portal.code.connect" }));

        expect(await screen.findByText('hotspot.portal.code.accepted:{"package":"1 day"}')).toBeInTheDocument();
        expect(login).not.toHaveBeenCalled();
    });

    // ভুল কোড দিলে API-এর কারণটি দেখায় কি না যাচাই করি।
    it("Wrong code: shows the reason and does not go to the router", async () => {
        page.search = HAND_OFF;
        vi.spyOn(portalApi, "checkHotspotCode").mockResolvedValue({ ok: false, message: "This code is not right. Check it and type it again." });
        const login = vi.spyOn(portalApi, "loginOnRouter").mockImplementation(() => {});
        render(<HotspotPortalView zone={ZONE} />);

        await userEvent.type(screen.getByPlaceholderText("hotspot.portal.code.placeholder"), "CH-000000");
        await userEvent.click(screen.getByRole("button", { name: "hotspot.portal.code.connect" }));

        expect(await screen.findByText("This code is not right. Check it and type it again.")).toBeInTheDocument();
        expect(login).not.toHaveBeenCalled();
    });

    // বেছে নেওয়া প্যাকেজ ও মোবাইল নম্বর দিয়ে বিকাশ পেমেন্ট শুরু হয় কি না যাচাই করি।
    it("Buy: starts the bKash payment for the chosen package, with the number and the way back", async () => {
        page.search = HAND_OFF;
        const buy = vi.spyOn(portalApi, "buyHotspotPackage").mockResolvedValue({ ok: false, message: "Online sale is paused for a moment. Please try again shortly, or buy a card." });
        render(<HotspotPortalView zone={ZONE} />);

        await userEvent.click(screen.getByRole("radio", { name: /1 day/ }));
        expect(screen.getByRole("button", { name: 'hotspot.portal.buy.pay:{"price":"20"}' })).toBeInTheDocument();
        await userEvent.type(screen.getByPlaceholderText("hotspot.portal.buy.phone.placeholder"), "01712345678");
        await userEvent.click(screen.getByRole("button", { name: 'hotspot.portal.buy.pay:{"price":"20"}' }));

        await waitFor(() => expect(buy).toHaveBeenCalledTimes(1));
        const [zoneId, body] = buy.mock.calls[0];
        expect(zoneId).toBe("zone-uuid");
        expect(body).toMatchObject({ package_id: "pack-day", phone: "01712345678", mac: "D4:6A:00:00:00:91" });
        expect(new URL(body.callback).searchParams.get("login")).toBe("http://10.30.0.1/login");
        expect(await screen.findByText("Online sale is paused for a moment. Please try again shortly, or buy a card.")).toBeInTheDocument();
    });

    // ভুল মোবাইল নম্বরে পেমেন্ট শুরু হয় না কি না যাচাই করি।
    it("Buy with a wrong number: asks for a mobile number and starts no payment", async () => {
        const buy = vi.spyOn(portalApi, "buyHotspotPackage");
        render(<HotspotPortalView zone={ZONE} />);

        await userEvent.type(screen.getByPlaceholderText("hotspot.portal.buy.phone.placeholder"), "12345");
        await userEvent.click(screen.getByRole("button", { name: 'hotspot.portal.buy.pay:{"price":"10"}' }));

        expect(await screen.findByText("hotspot.portal.buy.phone.errors.format")).toBeInTheDocument();
        expect(buy).not.toHaveBeenCalled();
    });

    // বিকাশ থেকে ফিরে কোড বড় করে দেখায় ও সংযোগের বোতাম দেয় কি না যাচাই করি।
    it("Back from bKash, paid: shows the code and connects with it", async () => {
        page.search = `${HAND_OFF}&paymentID=PAY-1&status=success`;
        vi.spyOn(portalApi, "completeHotspotPayment").mockResolvedValue({ ok: true, data: { status: "recorded", voucher: VOUCHER } });
        const login = vi.spyOn(portalApi, "loginOnRouter").mockImplementation(() => {});
        render(<HotspotPortalView zone={ZONE} />);

        expect(screen.getByText("pay.bkash.executing")).toBeInTheDocument();
        expect(await screen.findByTestId("bought-code")).toHaveTextContent("CH-482135");
        expect(screen.getByText("hotspot.portal.bought.keep_sms")).toBeInTheDocument();

        await userEvent.click(screen.getAllByRole("button", { name: "hotspot.portal.code.connect" })[0]);
        expect(login).toHaveBeenCalledWith("http://10.30.0.1/login", "CH-482135", "http://example.com/");
    });

    // রাউটার এখনো কোড না পেলে গ্রাহককে অপেক্ষা করতে বলা হয় কি না যাচাই করি।
    it("Back from bKash, router not told yet: shows the code and says it works in a minute", async () => {
        page.search = `${HAND_OFF}&paymentID=PAY-2&status=success`;
        vi.spyOn(portalApi, "completeHotspotPayment").mockResolvedValue({ ok: true, data: { status: "recorded", voucher: { ...VOUCHER, on_router: false } } });
        render(<HotspotPortalView zone={{ ...ZONE, sms_code: false }} />);

        expect(await screen.findByTestId("bought-code")).toHaveTextContent("CH-482135");
        expect(screen.getByText("hotspot.portal.bought.not_ready")).toBeInTheDocument();
        expect(screen.getByText("hotspot.portal.bought.keep")).toBeInTheDocument();
    });

    // টাকা পাওয়া গেছে কিন্তু কোড তৈরি হয়নি, তখন আবার টাকা না পাঠাতে বলা হয় কি না যাচাই করি।
    it("Back from bKash, money received but no code yet: says not to pay again and gives the help number", async () => {
        page.search = "paymentID=PAY-3&status=success";
        vi.spyOn(portalApi, "completeHotspotPayment").mockResolvedValue({ ok: true, data: { status: "processing", voucher: null } });
        render(<HotspotPortalView zone={ZONE} />);

        expect(await screen.findByText('hotspot.portal.buy.processing:{"phone":"01700000000"}')).toBeInTheDocument();
    });

    // পেমেন্ট বাতিল বা ব্যর্থ হলে তা জানানো হয় ও API-কে জিজ্ঞেস করা হয় না, তা যাচাই করি।
    it.each([
        ["cancel", "pay.bkash.cancelled"],
        ["failure", "pay.bkash.failed"],
    ])("Back from bKash with status %s: says %s and completes nothing", (status, text) => {
        page.search = `paymentID=PAY-4&status=${status}`;
        const complete = vi.spyOn(portalApi, "completeHotspotPayment");
        render(<HotspotPortalView zone={ZONE} />);

        expect(screen.getByText(text)).toBeInTheDocument();
        expect(complete).not.toHaveBeenCalled();
    });

    // বিকাশ পেমেন্ট সম্পন্ন করতে না পারলে কারণ দেখায় কি না যাচাই করি।
    it("Back from bKash, payment not completed: shows why", async () => {
        page.search = "paymentID=PAY-5&status=success";
        vi.spyOn(portalApi, "completeHotspotPayment").mockResolvedValue({ ok: false, message: "Insufficient Balance" });
        render(<HotspotPortalView zone={ZONE} />);

        expect(await screen.findByText("Insufficient Balance")).toBeInTheDocument();
    });
});

describe("hotspot zone login page dialog", () => {
    const zone = { id: "zone-uuid", name: "City Hostel", state: "running", setup_error: null, router_error: null } as unknown as HotspotZoneRow;

    // সেটআপ হওয়া জোনেই লগইন পেজের বোতাম থাকে কি না যাচাই করি।
    it("Zones list: offers the login page for a zone that is on its router, not for one that is not set up", () => {
        renderCell(HotspotZoneColumns, "actions", zone);
        expect(rowActions.last.find((action) => action.key === "login-page")?.visible).toBe(true);

        renderCell(HotspotZoneColumns, "actions", { ...zone, state: "not_set_up" });
        expect(rowActions.last.find((action) => action.key === "login-page")?.visible).toBe(false);
    });

    // ডায়ালগে পেজের ঠিকানা, রাউটারের ফাইল ও অনুমোদিত হোস্ট দেখায় কি না যাচাই করি।
    it("Dialog: asks for this site's page, and shows its address and what the router lets through", () => {
        api.answers["hotspot-zones/zone-uuid/login-page"] = {
            portal_url: "https://wifi.test/hotspot/zone-uuid",
            html: "<html></html>",
            walled_garden: ["wifi.test", "*.bka.sh"],
        };

        render(<HotspotZoneLoginPageDialog zone={zone} open onOpenChange={() => {}} />);

        expect(api.queries[0]).toMatchObject({ url: "hotspot-zones/zone-uuid/login-page", params: { origin: window.location.origin }, enabled: true });
        expect(screen.getByTestId("login-page-url")).toHaveAttribute("href", "https://wifi.test/hotspot/zone-uuid");
        expect(screen.getByTestId("login-page-hosts")).toHaveTextContent("wifi.test, *.bka.sh");
        expect(screen.getByRole("button", { name: /hotspot.zone.login_page.router.button/ })).toBeEnabled();
    });

    // ঠিকানা লোড না হওয়া পর্যন্ত ডাউনলোড বোতাম বন্ধ থাকে কি না যাচাই করি।
    it("Dialog still loading: keeps the box and switches the download off", () => {
        render(<HotspotZoneLoginPageDialog zone={zone} open onOpenChange={() => {}} />);

        expect(screen.getByTestId("login-page-box")).toBeInTheDocument();
        expect(screen.queryByTestId("login-page-url")).toBeNull();
        expect(screen.getByRole("button", { name: /hotspot.zone.login_page.router.button/ })).toBeDisabled();
    });
});
