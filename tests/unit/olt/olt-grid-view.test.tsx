import { act, render, renderHook, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import OltCard from "@/components/olt/olt-card";
import { signalCounts } from "@/components/olt/olt-signal";
import type { OltRow } from "@/components/olt/olt-type";
import OnuDonut from "@/components/olt/onu-donut";
import { useOltListView } from "@/components/olt/use-olt-list-view";

const i18n = vi.hoisted(() => ({
    i18n: { language: "en" },
    t: (key: string, options?: Record<string, unknown>) => {
        const params = Object.entries(options ?? {}).filter(([name]) => name !== "defaultValue");
        return params.length ? `${key}|${params.map(([name, value]) => `${name}=${value}`).join(",")}` : key;
    },
}));
vi.mock("react-i18next", () => ({ useTranslation: () => i18n }));

const company = vi.hoisted(() => ({ settings: {} as Record<string, unknown> }));
vi.mock("@/context/app-provider", () => ({
    usePermissions: () => ({ hasPermission: () => true }),
    useOptionalSettings: () => company.settings,
}));

vi.mock("@/components/monitoring/ping-dialog", () => ({ default: () => null }));

const olt: OltRow = {
    id: "olt-uuid",
    name: "Office 16Port",
    device_ip: "10.0.0.2",
    vendor: "vsol",
    model: "V1600D16",
    network: { name: "Router_1" },
    zone: null,
    monitor_enabled: true,
    monitor_state: "up",
    state_changed_at: null,
    last_checked_at: null,
    last_rtt_ms: 3,
    uptime_24h: 100,
    clients_total: 664,
    onus_total: 723,
    onus_online: 681,
    onus_signal: { good: 621, near_limit: 1, low: 45, too_strong: 14, offline: 41, unknown: 1 },
    onu_data: { fresh: true, reason: null, as_of: null },
    access: { configured: true, last_poll_at: null, last_test_ok: true },
};

describe("OLT grid view", () => {
    // API থেকে আসা সিগন্যাল ভাগ ব্যবহার হয়, আর পুরোনো API-তে অনলাইন = ভালো এবং বাকি = অফলাইন ধরা হয় কি না যাচাই করি।
    it("Signal slices: use the API counts, and on an older API count online as good and the rest as offline", () => {
        expect(signalCounts(olt)).toEqual(olt.onus_signal);
        expect(signalCounts({ onus_total: 10, onus_online: 7, onus_signal: undefined })).toEqual({
            good: 7, near_limit: 0, low: 0, too_strong: 0, offline: 3, unknown: 0,
        });
    });

    // ডোনাটের প্রতিটি অংশ মোটের অনুপাতে আঁকা হয় এবং বড় total দিলে বাকি অংশ ধূসর থাকে কি না যাচাই করি।
    it("Donut: draws each segment as its share, and a larger total leaves the rest as grey track", () => {
        const segments = [
            { key: "a", value: 3, ring: "stroke-a" },
            { key: "b", value: 1, ring: "stroke-b" },
            { key: "c", value: 0, ring: "stroke-c" },
        ];
        const { container, rerender } = render(<OnuDonut segments={segments} label="ring" />);
        const dashes = () => Array.from(container.querySelectorAll("circle[pathLength]")).map((c) => c.getAttribute("stroke-dasharray"));
        expect(dashes()).toEqual(["75 25", "25 75"]);

        rerender(<OnuDonut segments={segments} label="ring" total={8} />);
        expect(dashes()).toEqual(["37.5 62.5", "12.5 87.5"]);
    });

    // কার্ডে নাম, মোট ONU, প্রতিটি সিগন্যাল সংখ্যা, ক্লায়েন্ট সংখ্যা এবং View/Health লিংক দেখায় কি না যাচাই করি।
    it("Card: shows the name, ONU total, a count per signal slice, clients and the View and Health check links", () => {
        render(<OltCard olt={olt} canShow canPing />);

        expect(screen.getByRole("link", { name: "Office 16Port" }).getAttribute("href")).toBe("/olts/view/olt-uuid");
        expect(screen.getByText("723")).toBeTruthy();
        for (const count of ["621", "45", "14", "41"]) expect(screen.getByText(count)).toBeTruthy();
        expect(screen.getByText("olt.grid.signal.too_strong")).toBeTruthy();
        expect(screen.getByText("664")).toBeTruthy();
        expect(screen.getByText("V1600D16 · Router_1")).toBeTruthy();
        expect(screen.getByRole("link", { name: "olt.actions.view" }).getAttribute("href")).toBe("/olts/view/olt-uuid");
        expect(screen.getByRole("link", { name: "olt.actions.health" }).getAttribute("href")).toBe("/olts/view/olt-uuid/health");
    });

    // ONU-র তথ্য পুরোনো হলে কার্ডে কারণসহ নোট দেখায় এবং অনুমতি না থাকলে নাম লিংক হয় না কি না যাচাই করি।
    it("Card: notes old ONU data while the OLT is down, and shows the name without a link when View is not allowed", () => {
        render(
            <OltCard
                olt={{ ...olt, monitor_state: "down", onu_data: { fresh: false, reason: "olt_down", as_of: "2026-12-15T01:39:18Z" } }}
                canShow={false}
                canPing={false}
            />,
        );

        expect(screen.getByText(/^olt\.onu_data\.olt_down/)).toBeTruthy();
        expect(screen.queryByRole("link", { name: "Office 16Port" })).toBeNull();
        expect(screen.queryByRole("link", { name: "olt.actions.view" })).toBeNull();
    });
});

describe("OLT list view choice", () => {
    beforeEach(() => {
        company.settings = {};
    });

    // কিছু সেভ না থাকলে বা অজানা মান থাকলে লিস্ট ভিউ, আর কোম্পানি গ্রিড সেভ করলে গ্রিড ভিউতে খোলে কি না যাচাই করি।
    it("Default view: opens as list without a saved value or with an unknown one, and as grid when the company saved grid", () => {
        expect(renderHook(() => useOltListView()).result.current[0]).toBe("list");

        company.settings = { olt_default_view: "table" };
        expect(renderHook(() => useOltListView()).result.current[0]).toBe("list");

        company.settings = { olt_default_view: "grid" };
        expect(renderHook(() => useOltListView()).result.current[0]).toBe("grid");
    });

    // বাটনে বদলানো ভিউ শুধু এই ভিজিটে থাকে, নতুন করে খুললে আবার সেভ করা ডিফল্টে ফেরে, আর নতুন ডিফল্ট সেভ হলে সেটাই দেখায় কি না যাচাই করি।
    it("View button: switches for this visit only, a new visit opens in the saved default, and a newly saved default shows at once", () => {
        const visit = renderHook(() => useOltListView());
        act(() => visit.result.current[1]("grid"));
        expect(visit.result.current[0]).toBe("grid");

        expect(renderHook(() => useOltListView()).result.current[0]).toBe("list");

        company.settings = { olt_default_view: "list" };
        visit.rerender();
        expect(visit.result.current[0]).toBe("grid");

        company.settings = { olt_default_view: "grid" };
        visit.rerender();
        act(() => visit.result.current[1]("list"));
        company.settings = { olt_default_view: "list" };
        visit.rerender();
        expect(visit.result.current[0]).toBe("list");
        company.settings = { olt_default_view: "grid" };
        visit.rerender();
        expect(visit.result.current[0]).toBe("grid");
    });
});
