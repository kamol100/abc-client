import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import OltPortsSection from "@/components/olt/olt-ports-section";
import type { OltPonPort } from "@/components/olt/olt-type";

const i18n = vi.hoisted(() => ({
    i18n: { language: "en" },
    t: (key: string, options?: Record<string, unknown>) => {
        const params = Object.entries(options ?? {}).filter(([name]) => name !== "defaultValue");
        return params.length ? `${key}|${params.map(([name, value]) => `${name}=${value}`).join(",")}` : key;
    },
}));
vi.mock("react-i18next", () => ({ useTranslation: () => i18n }));
vi.mock("@/components/olt/olt-port-history", () => ({ default: () => null }));
vi.mock("@/components/monitoring/monitoring-format", async (original) => ({
    ...(await original<typeof import("@/components/monitoring/monitoring-format")>()),
    useMonitoringFormat: () => ({ relative: (value: string) => `rel:${value}` }),
}));

// The last poll of this OLT: three ports up, one link down.
const ports: OltPonPort[] = [
    { id: 1, name: "EPON0/1", oper_state: "up", onu_total: 21, onu_online: 19 },
    { id: 2, name: "EPON0/2", oper_state: "up", onu_total: 18, onu_online: 18 },
    { id: 3, name: "EPON0/3", oper_state: "up", onu_total: 16, onu_online: 16 },
    { id: 4, name: "EPON0/4", oper_state: "down", onu_total: 0, onu_online: 0 },
];
const section = (stale: "olt_down" | "stale" | null) =>
    render(
        <OltPortsSection
            oltId="olt"
            ponPorts={ports}
            uplinkPorts={[]}
            staleNote={null}
            stale={stale}
            oltDownSince="2026-11-20T17:47:06Z"
            canListOnus={false}
        />
    );

describe("OltPortsSection", () => {
    it("shows the polled states while the data is current", () => {
        section(null);
        expect(screen.getAllByText("olt.ports.status.up")).toHaveLength(3);
        expect(screen.getAllByText("olt.ports.status.link_down")).toHaveLength(1);
        expect(screen.getByText("olt.pon_ports.online|online=19,total=21")).toBeInTheDocument();
        expect(screen.queryByText("rel:2026-11-20T17:47:06Z")).toBeNull();
    });

    it("shows no port as up while the OLT is down", () => {
        section("olt_down");
        expect(screen.queryByText("olt.ports.status.up")).toBeNull();
        expect(screen.getAllByText("olt.ports.status.olt_down")).toHaveLength(4);
        expect(screen.getByText("olt.ports.summary.olt_down|count=4")).toBeInTheDocument();
    });

    it("says the ONU counts are from the last poll and when the OLT went down", () => {
        section("olt_down");
        expect(screen.getByText("olt.pon_ports.online_last_poll|online=19,total=21")).toBeInTheDocument();
        expect(screen.queryByText("olt.pon_ports.online|online=19,total=21")).toBeNull();
        expect(screen.getAllByText("rel:2026-11-20T17:47:06Z")).toHaveLength(4);
    });

    it("shows every port as unknown when the last poll is old", () => {
        section("stale");
        expect(screen.queryByText("olt.ports.status.up")).toBeNull();
        expect(screen.getAllByText("olt.ports.status.unknown")).toHaveLength(4);
        expect(screen.getByText("olt.pon_ports.online_last_poll|online=18,total=18")).toBeInTheDocument();
        expect(screen.queryByText("rel:2026-11-20T17:47:06Z")).toBeNull();
    });
});
