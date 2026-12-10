import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import SystemHealthFinding from "@/components/system-health/system-health-finding";
import type { HealthFinding } from "@/components/system-health/system-health-model";

const mutate = vi.fn();

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) => (params && "clients" in params ? `${key}:${params.clients}` : key),
    i18n: { language: "en", exists: (key: string) => key.endsWith("_reseller") && key.includes("clients_without") },
  }),
}));
vi.mock("@/hooks/use-api-mutation", () => ({
  default: () => ({ mutate, isPending: false }),
}));
vi.mock("@/components/clients/view-mode/client-view-link", () => ({
  default: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));

const finding = (overrides: Partial<HealthFinding> = {}): HealthFinding => ({
  check: "clients_without_termination_date",
  severity: "warning",
  params: { clients: 3 },
  columns: ["client", "username"],
  rows: [{ id: 1, uuid: "u-1", sid: "107", name: "Rahim", username: "rahim@net", reseller: null }],
  total: 3,
  dismissable: false,
  ...overrides,
});

describe("System health finding card", () => {
  // কার্ডে সমস্যার শিরোনাম সংখ্যাসহ, ক্লায়েন্টের সারি, "আরও আছে" লেখা এবং "ঠিক করতে যান" লিংক দেখায় কি না যাচাই করি।
  it("Finding card - warning: shows the title with its count, the client rows and Go to fix", () => {
    render(<SystemHealthFinding finding={finding()} audience="company" canDismiss onReport={vi.fn()} />);

    expect(screen.getByText("system_health.checks.clients_without_termination_date.title:3")).toBeInTheDocument();
    expect(screen.getByText("Rahim")).toBeInTheDocument();
    expect(screen.getByText("rahim@net")).toBeInTheDocument();
    expect(screen.getByText("system_health.more_rows")).toBeInTheDocument();
    expect(screen.getByTestId("health-fix-clients_without_termination_date")).toHaveAttribute("href", "/clients");
    // A warning cannot be hidden.
    expect(screen.queryByTestId("health-hide-clients_without_termination_date")).not.toBeInTheDocument();
  });

  // রিসেলার পাঠকের জন্য রিসেলারের নিজস্ব শিরোনাম ব্যবহার হয় কি না যাচাই করি।
  it("Finding card - reseller reader: uses the reseller wording of the title", () => {
    render(<SystemHealthFinding finding={finding()} audience="reseller" canDismiss={false} onReport={vi.fn()} />);

    expect(screen.getByText("system_health.checks.clients_without_termination_date.title_reseller:3")).toBeInTheDocument();
  });

  // লুকানো যায় এমন নোটিশে "লুকান" বাটন থাকে এবং চাপলে সেই চেকটি লুকানোর অনুরোধ যায় কি না যাচাই করি।
  it("Finding card - dismissable notice: Hide sends the check to hide", () => {
    render(
      <SystemHealthFinding
        finding={finding({ check: "auto_inactive_off", severity: "notice", dismissable: true, rows: [], columns: [], total: 0 })}
        audience="company"
        canDismiss
        onReport={vi.fn()}
      />,
    );

    screen.getByTestId("health-hide-auto_inactive_off").click();
    expect(mutate).toHaveBeenCalledWith({ check: "auto_inactive_off" });
  });

  // মুছে ফেলা নেটওয়ার্ক লাল "মুছে ফেলা হয়েছে" লেখায় দেখায় কি না যাচাই করি।
  it("Finding card - client on a deleted network: shows the network as Deleted", () => {
    render(
      <SystemHealthFinding
        finding={finding({
          check: "past_termination_date",
          severity: "notice",
          columns: ["client", "network"],
          rows: [{ id: 2, uuid: "u-2", sid: null, name: "Karim", network: "deleted" }],
          total: 1,
        })}
        audience="company"
        canDismiss={false}
        onReport={vi.fn()}
      />,
    );

    expect(screen.getByText("system_health.network_deleted")).toBeInTheDocument();
  });
});
