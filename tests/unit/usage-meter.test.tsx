import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import UsageMeter, { usagePercent, usageTone } from "@/components/usage-meter";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, unknown>) => (values ? `${key} ${JSON.stringify(values)}` : key),
  }),
}));

describe("UsageMeter", () => {
  // ব্যবহারের শতাংশ পূর্ণসংখ্যায় আসে, সীমা ছাড়ালেও ১০০-তে থামে, আর সীমা না থাকলে শতাংশ থাকে না কিনা যাচাই করি।
  it("Usage meter: rounds the percent down, stops at 100, and has none without a limit", () => {
    expect(usagePercent(462, 500)).toBe(92);
    expect(usagePercent(620, 500)).toBe(100);
    expect(usagePercent(10, null)).toBeNull();
    expect(usagePercent(10, 0)).toBeNull();
  });

  // ৮০% থেকে হলুদ আর ৯৫% থেকে লাল রং হয় কিনা যাচাই করি।
  it("Usage meter: turns amber at 80 percent and red at 95 percent", () => {
    expect(usageTone(79)).toBe("normal");
    expect(usageTone(80)).toBe("warning");
    expect(usageTone(95)).toBe("danger");
    expect(usageTone(null)).toBe("normal");
  });

  // সীমা থাকলে "৪৬২ / ৫০০ · ৯২%" লেখা ও লাল নয়, হলুদ বার দেখায় কিনা যাচাই করি।
  it("Usage meter: shows used of limit with an amber bar near the limit", () => {
    render(<UsageMeter label="subscription.usage.clients" used={462} limit={500} hint="next slab" />);

    const meter = screen.getByRole("meter");
    expect(meter).toHaveAttribute("aria-valuenow", "462");
    expect(meter).toHaveAttribute("aria-valuemax", "500");
    expect(meter.firstElementChild).toHaveAttribute("data-tone", "warning");
    expect(screen.getByText(/usage_meter.of_limit/)).toHaveTextContent('"percent":92');
    expect(screen.getByText("next slab")).toBeInTheDocument();
  });

  // সীমা না থাকলে "সীমা নেই" লেখা দেখায় কিনা যাচাই করি।
  it("Usage meter: says there is no limit when none is set", () => {
    render(<UsageMeter label="subscription.usage.clients" used={40} limit={null} />);

    expect(screen.getByText(/usage_meter.no_limit/)).toBeInTheDocument();
  });
});
