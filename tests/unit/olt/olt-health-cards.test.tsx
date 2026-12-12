import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Cpu } from "lucide-react";
import HealthGauge from "@/components/olt/health/health-gauge";
import OnuStatusCard from "@/components/olt/health/onu-status-card";
import PonCapacityCard from "@/components/olt/health/pon-capacity-card";
import type { OltHealth } from "@/components/olt/health/olt-health-type";

const i18n = vi.hoisted(() => ({
    i18n: { language: "en" },
    t: (key: string, options?: Record<string, unknown>) => {
        const params = Object.entries(options ?? {}).filter(([name]) => name !== "defaultValue");
        return params.length ? `${key}|${params.map(([name, value]) => `${name}=${value}`).join(",")}` : key;
    },
}));
vi.mock("react-i18next", () => ({ useTranslation: () => i18n }));

const onus: OltHealth["onus"] = { total: 211, online: 165, power_off: 4, wire_down: 42, offline: 0, issues: 46 };

const pon: OltHealth["pon"] = {
    capacity_override: null,
    capacity_defaults: { GPON: 128, EPON: 64 },
    ports: [
        { id: 1, port_index: 1, name: "EPON0/1", type: "EPON", oper_state: "up", onu_total: 20, onu_online: 18, capacity: 64, capacity_source: "type", temperature_c: 41 },
        { id: 2, port_index: 2, name: "EPON0/2", type: "EPON", oper_state: "down", onu_total: 64, onu_online: 0, capacity: 64, capacity_source: "type", temperature_c: null },
    ],
    totals: { ports: 2, capacity: 128, registered: 84, online: 18 },
};

describe("OLT health cards", () => {
    // গেজে মান, লেভেল ও ক্যাপশন দেখায় এবং মান না থাকলে "জানানো হয়নি" লেখা আসে কি না যাচাই করি।
    it("Gauge: shows the value, caption and level word, and Not reported without a value", () => {
        const { rerender } = render(
            <HealthGauge icon={Cpu} label="CPU" valueText="9%" value={9} max={100} caption="SmartAX MA5683T" level="optimal" />,
        );
        expect(screen.getByText("9%")).toBeTruthy();
        expect(screen.getByText("SmartAX MA5683T")).toBeTruthy();
        expect(screen.getByText("olt.health.level.optimal")).toBeTruthy();

        rerender(<HealthGauge icon={Cpu} label="CPU" valueText="—" value={null} max={100} caption={null} level={null} />);
        expect(screen.getByText("olt.health.not_reported")).toBeTruthy();
        expect(screen.getByRole("figure").getAttribute("aria-label")).toBe("CPU: —, olt.health.not_reported");
    });

    // ONU কার্ডে অনলাইন সংখ্যা, মোট, অনলাইন শতাংশ এবং পাওয়ার বন্ধ/তার বিচ্ছিন্ন সারির সংখ্যা ঠিক দেখায় কি না যাচাই করি।
    it("ONU status: shows online of total, the online percent and one count per status row", () => {
        render(<OnuStatusCard onus={onus} asOf={null} />);

        expect(screen.getByText("165")).toBeTruthy();
        expect(screen.getByText("olt.health.onus.of_total|total=211")).toBeTruthy();
        expect(screen.getByText("78%")).toBeTruthy();
        expect(screen.getByText("olt.health.onus.count|count=4")).toBeTruthy();
        expect(screen.getByText("olt.health.onus.count|count=42")).toBeTruthy();
        expect(screen.getByText("olt.health.onus.count|count=0")).toBeTruthy();
    });

    // PON কার্ডে প্রতি পোর্টের বার, শতাংশ, ডিফল্ট ধারণক্ষমতার নোট এবং মোট হিসাব দেখায় কি না যাচাই করি।
    it("PON capacity: shows one bar per port with its percent, the default capacity note and the totals", () => {
        render(<PonCapacityCard pon={pon} onus={onus} model="P3310D" />);

        expect(screen.getByText("0/1")).toBeTruthy();
        expect(screen.getByText("31%")).toBeTruthy();
        expect(screen.getByText("100%")).toBeTruthy();
        expect(screen.getByText("P3310D · EPON")).toBeTruthy();
        expect(screen.getByText("olt.health.pon.capacity_default|gpon=128,epon=64")).toBeTruthy();
        expect(screen.getByText("olt.health.pon.max_capacity_per|count=64")).toBeTruthy();
        expect(screen.getByText("olt.health.pon.cap_value|count=128")).toBeTruthy();
        expect(screen.getByText("olt.health.pon.issues_value|count=46")).toBeTruthy();
        expect(screen.getAllByRole("img", { name: /EPON0\/2: 64 registered|name=EPON0\/2/ })).toHaveLength(1);
    });

    // কোনো PON পোর্ট না থাকলে খালি অবস্থার বার্তা দেখায় এবং ওএলটির নিজস্ব ধারণক্ষমতা নোট আসে কি না যাচাই করি।
    it("PON capacity: shows the empty message without ports and the OLT's own capacity when set", () => {
        render(<PonCapacityCard pon={{ ...pon, ports: [], capacity_override: 32 }} onus={onus} model={null} />);

        expect(screen.getByText("olt.health.pon.empty")).toBeTruthy();
        expect(screen.getByText("olt.health.pon.capacity_override|count=32")).toBeTruthy();
    });
});
