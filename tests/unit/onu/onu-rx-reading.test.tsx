import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import OnuRxReading from "@/components/onu/onu-rx-reading";
import { onuIsDown } from "@/components/onu/onu-power";

const i18n = vi.hoisted(() => ({
    i18n: { language: "en" },
    t: (key: string, options?: Record<string, unknown>) => {
        const params = Object.entries(options ?? {}).filter(([name]) => name !== "defaultValue");
        return params.length ? `${key}|${params.map(([name, value]) => `${name}=${value}`).join(",")}` : key;
    },
}));
vi.mock("react-i18next", () => ({ useTranslation: () => i18n }));

const lowSince = new Date(Date.now() - 2 * 3600 * 1000).toISOString();

describe("ONU RX reading", () => {
    // বন্ধ (অফলাইন, LOS, পাওয়ার কাট) ONU ঠিকভাবে চেনা হয় কিনা যাচাই
    it("ONU down: offline, LOS and power cut count as down; online and unknown do not", () => {
        expect(["offline", "los", "dying_gasp"].every(onuIsDown)).toBe(true);
        expect(onuIsDown("online")).toBe(false);
        expect(onuIsDown("unknown")).toBe(false);
    });

    // অনলাইন ONU-র রিডিং রঙসহ লাইভ দেখায় এবং দুর্বল থাকার সময় গোনা চলে কিনা যাচাই
    it("ONU RX reading: shows an online ONU's reading in its level colour with the running low timer", () => {
        render(<OnuRxReading rx={-28.5} status="online" threshold={-27} lowSince={lowSince} />);
        expect(screen.getByText("-28.50 dBm")).toHaveClass("text-destructive");
        expect(screen.getByText(/^onu\.low_for\|duration=/)).toBeInTheDocument();
        expect(screen.queryByText("onu.rx_before_down")).not.toBeInTheDocument();
    });

    // বন্ধ ONU-র রিডিং ধূসর ও "বন্ধ হওয়ার আগের" লেখাসহ দেখায় এবং দুর্বলের টাইমার থেমে যায় কিনা যাচাই
    it("ONU RX reading: shows a down ONU's last reading grey, marked as from before it went down, with no running low timer", () => {
        render(<OnuRxReading rx={-33} status="offline" threshold={-27} lowSince={lowSince} lastOnlineAt="2026-12-05T10:00:00Z" />);
        const value = screen.getByText("-33.00 dBm");
        expect(value).toHaveClass("text-muted-foreground");
        expect(value).not.toHaveClass("text-destructive");
        expect(screen.getByText("onu.rx_before_down")).toBeInTheDocument();
        expect(screen.getByText("onu.was_low")).toBeInTheDocument();
        expect(screen.queryByText(/onu\.low_for/)).not.toBeInTheDocument();
    });

    // কোনো রিডিং না থাকলে "বন্ধ হওয়ার আগের" লেখা দেখায় না কিনা যাচাই
    it("ONU RX reading: adds no note when a down ONU has no reading at all", () => {
        render(<OnuRxReading rx={null} status="los" threshold={-27} />);
        expect(screen.queryByText("onu.rx_before_down")).not.toBeInTheDocument();
    });
});
