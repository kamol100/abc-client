import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SystemHealthBadge } from "@/components/system-health/system-health-badge";
import type { HealthSummary } from "@/components/system-health/system-health-model";

let allowed = true;
let summary: HealthSummary | undefined;

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en", exists: () => false } }),
}));
vi.mock("@/context/app-provider", () => ({
  usePermissions: () => ({ hasPermission: () => allowed }),
}));
vi.mock("@/hooks/use-api-query", () => ({
  default: () => ({ data: summary ? { success: true, data: summary } : undefined }),
}));

const counts = (critical: number, warning: number, notice: number) => ({ critical, warning, notice });

describe("System health badge", () => {
  beforeEach(() => {
    allowed = true;
    summary = undefined;
  });

  // জরুরি সমস্যা থাকলে ব্যাজ লাল (critical) হয় এবং মোট খোলা সমস্যার সংখ্যা দেখায় কি না যাচাই করি।
  it("Top-bar badge - critical problem: red badge with the open problem count", () => {
    summary = { audience: "company", ran_at: null, counts: counts(1, 3, 4), top: [] };
    render(<SystemHealthBadge />);

    expect(screen.getByTestId("health-badge")).toHaveAttribute("data-tone", "critical");
    expect(screen.getByTestId("health-badge-count")).toHaveTextContent("8");
  });

  // কোনো সমস্যা না থাকলে ব্যাজ সবুজ (সুস্থ) হয় এবং কোনো সংখ্যা দেখায় না কি না যাচাই করি।
  it("Top-bar badge - nothing open: healthy badge without a count", () => {
    summary = { audience: "reseller", ran_at: null, counts: counts(0, 0, 0), top: [] };
    render(<SystemHealthBadge />);

    expect(screen.getByTestId("health-badge")).toHaveAttribute("data-tone", "healthy");
    expect(screen.queryByTestId("health-badge-count")).not.toBeInTheDocument();
  });

  // রিপোর্ট লোড হওয়ার আগেও ব্যাজের বাটন জায়গা ধরে রাখে, যাতে টপ বার না সরে।
  it("Top-bar badge - loading: keeps its button in place before the summary arrives", () => {
    render(<SystemHealthBadge />);

    expect(screen.getByTestId("health-badge")).toHaveAttribute("data-tone", "loading");
  });

  // পারমিশন না থাকলে টপ বারে কোনো ব্যাজ দেখায় না কি না যাচাই করি।
  it("Top-bar badge - without system-health.access: shows nothing", () => {
    allowed = false;
    render(<SystemHealthBadge />);

    expect(screen.queryByTestId("health-badge")).not.toBeInTheDocument();
  });
});
