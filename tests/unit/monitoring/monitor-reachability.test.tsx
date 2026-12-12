import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import MonitorStateBadge from "@/components/monitoring/monitor-state-badge";
import NotAnsweringBadge, { monitorReason } from "@/components/monitoring/not-answering-badge";

const i18n = vi.hoisted(() => ({
    i18n: { language: "en" },
    t: (key: string, options?: Record<string, unknown>) => {
        const params = Object.entries(options ?? {}).filter(([name]) => name !== "defaultValue");
        return params.length ? `${key}|${params.map(([name, value]) => `${name}=${value}`).join(",")}` : key;
    },
}));
vi.mock("react-i18next", () => ({ useTranslation: () => i18n }));

describe("device reachability", () => {
    // পিং ব্যর্থ হলেও কেন ডিভাইস ডাউন নয়, সেই কারণ ঠিকভাবে বেছে নেওয়া হয় কিনা যাচাই
    it("Reachability reason: names SNMP for an up OLT with failed pings and traffic for an unreachable device", () => {
        expect(monitorReason("up", "snmp", 3)).toBe("snmp");
        expect(monitorReason("up", "snmp", 0)).toBeNull();
        expect(monitorReason("up", "ping", 1)).toBeNull();
        expect(monitorReason("unreachable", "traffic", null)).toBe("traffic");
        expect(monitorReason("down", null, 4)).toBeNull();
    });

    // এসএনএমপি-র কারণ থাকলে "সাড়া দিচ্ছে না" লাইনের বদলে কারণটি দেখানো হয় কিনা যাচাই
    it("Reachability reason: shows the SNMP reason in place of the not answering line", () => {
        render(<NotAnsweringBadge state="up" failures={3} threshold={2} via="snmp" />);
        expect(screen.getByRole("status")).toHaveTextContent("monitoring.reason.snmp");
    });

    // নাগালের বাইরে থাকা ডিভাইসে গ্রাহক অনলাইন থাকার কারণ দেখানো হয় কিনা যাচাই
    it("Reachability reason: shows the customers online reason for an unreachable device", () => {
        render(<NotAnsweringBadge state="unreachable" failures={null} threshold={null} via="traffic" />);
        expect(screen.getByRole("status")).toHaveTextContent("monitoring.reason.traffic");
    });

    // নাগালের বাইরে অবস্থার জন্য আলাদা ব্যাজ লেখা দেখানো হয় কিনা যাচাই
    it("State badge: labels the unreachable state as not reachable", () => {
        render(<MonitorStateBadge state="unreachable" />);
        expect(screen.getByText("monitoring.state.unreachable")).toBeInTheDocument();
    });
});
