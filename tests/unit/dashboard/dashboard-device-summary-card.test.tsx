import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import DashboardDeviceSummaryCard from "@/components/dashboard/items/DashboardDeviceSummaryCard";
import { DashboardDeviceSummarySchema, type DashboardDeviceSummary } from "@/components/dashboard/dashboard-type";

const permissionState = vi.hoisted(() => ({ granted: new Set<string>(["olts.access", "onus.access", "monitoring.summary"]) }));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => (options ? `${key} ${JSON.stringify(options)}` : key),
    i18n: { language: "en" },
  }),
}));

vi.mock("@/context/app-provider", () => ({
  usePermissions: () => ({ hasPermission: (name: string) => permissionState.granted.has(name) }),
}));

const data: DashboardDeviceSummary = DashboardDeviceSummarySchema.parse({
  generated_at: "2026-12-20T10:00:00+06:00",
  olts: { total: 15, up: 13, down: 2, unreachable: 0, unknown: 0, not_monitored: 0 },
  onus: { total: 100, online: 75, good: 60, near_limit: 6, low: 7, too_strong: 1, no_reading: 1, los: 10, dying_gasp: 5, offline: 9, unknown: 1 },
  threshold_dbm: -27,
  near_limit_dbm: -25,
  incidents: { open_outages: 2, pon_ports_down: 3, uplinks_down: 0 },
  onu_data: { olts_total: 15, olts_polled: 14, olts_not_polled: 1, last_poll_at: "2026-12-20T09:58:00+06:00" },
});

function row(labelKey: string): HTMLElement {
  const label = screen.getByText(labelKey);
  const element = label.closest("a, div.flex");
  if (!(element instanceof HTMLElement)) throw new Error(`no row for ${labelKey}`);
  return element;
}

describe("DashboardDeviceSummaryCard", () => {
  // ড্যাশবোর্ড যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «প্রতিটি সমস্যার লাইন নিজের ছাঁকা তালিকা খোলে»।
  it("Network devices card - every permission granted: each issue line opens its filtered list", () => {
    permissionState.granted = new Set(["olts.access", "onus.access", "monitoring.summary"]);
    render(<DashboardDeviceSummaryCard data={data} isLoading={false} isError={false} />);

    expect(row("dashboard.devices.rows.los")).toHaveAttribute("href", "/onus?status=los");
    expect(row("dashboard.devices.rows.dying_gasp")).toHaveAttribute("href", "/onus?status=dying_gasp");
    expect(row("dashboard.devices.rows.offline")).toHaveAttribute("href", "/onus?status=offline");
    expect(row("dashboard.devices.rows.near_limit")).toHaveAttribute("href", "/onus?near_limit=1");
    expect(row("dashboard.devices.rows.low")).toHaveAttribute("href", "/onus?low_power=1");
    expect(row("dashboard.devices.rows.down")).toHaveAttribute("href", "/olts");
    expect(row("dashboard.devices.rows.pon_ports_down")).toHaveAttribute("href", "/noc");
    expect(row("dashboard.devices.rows.los")).toHaveTextContent(/10$/);
    expect(screen.getByText(/dashboard\.devices\.onus_online/)).toHaveTextContent('"percent":75');
    expect(screen.getByText(/dashboard\.devices\.not_polled/)).toBeInTheDocument();
  });

  // ড্যাশবোর্ড যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «ONU তালিকার অনুমতি না থাকলে লাইন শুধু লেখা থাকে»।
  it("Network devices card - user without the ONU list permission: the ONU lines are plain text, the OLT lines still open", () => {
    permissionState.granted = new Set(["olts.access"]);
    render(<DashboardDeviceSummaryCard data={data} isLoading={false} isError={false} />);

    expect(row("dashboard.devices.rows.los").tagName).toBe("DIV");
    expect(row("dashboard.devices.rows.low").tagName).toBe("DIV");
    expect(row("dashboard.devices.rows.down")).toHaveAttribute("href", "/olts");
  });

  // ড্যাশবোর্ড যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «লোড হওয়ার সময় সব লাইন একই জায়গায় থাকে, কোনো লিংক থাকে না»।
  it("Network devices card - loading: every line keeps its place and none is a link yet", () => {
    permissionState.granted = new Set(["olts.access", "onus.access", "monitoring.summary"]);
    const { container } = render(<DashboardDeviceSummaryCard data={data} isLoading isError={false} />);

    expect(screen.queryAllByRole("link")).toHaveLength(0);
    // 4 groups × 4 lines, the empty slot of the shorter group included.
    expect(container.querySelectorAll(".h-6")).toHaveLength(16);
  });

  // লোড হওয়ার সময় কোনো <p>-এর ভেতরে স্কেলেটনের <div> থাকে না কিনা যাচাই করি, নইলে ব্রাউজারে hydration ত্রুটি দেখায়।
  it("Network devices card - loading: no skeleton block sits inside a paragraph", () => {
    permissionState.granted = new Set(["olts.access", "onus.access", "monitoring.summary"]);
    const { container } = render(<DashboardDeviceSummaryCard data={data} isLoading isError={false} />);

    expect(container.querySelectorAll("p div")).toHaveLength(0);
  });
});
