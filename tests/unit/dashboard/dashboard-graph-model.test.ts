import { describe, expect, it } from "vitest";
import { buildBilledCollected, formatCompactAmount } from "@/components/dashboard/dashboard-graph-model";
import type { DashboardGraph } from "@/components/dashboard/dashboard-type";

const graph = (months: string[], paid: number[], due: number[], total: number[] = []): DashboardGraph => ({
  months,
  series: [
    { name: "Total invoice", data: total },
    { name: "Paid", data: paid },
    { name: "Due", data: due },
  ],
});

describe("Dashboard graph: billed and collected", () => {
  // প্রতি মাসের বার = আদায় + বাকি, এবং আদায়ের হার সেই মাসের বিলের অংশ হিসেবে আসে কিনা যাচাই করি।
  it("Dashboard graph: makes each month's bar from what is collected and what is still due", () => {
    const view = buildBilledCollected(graph(["Jan", "Feb"], [900, 600], [100, 600], [1100, 1300]));

    expect(view.months.map(({ month, billed, collected, due, rate }) => ({ month, billed, collected, due, rate }))).toEqual([
      { month: "Jan", billed: 1000, collected: 900, due: 100, rate: 90 },
      { month: "Feb", billed: 1200, collected: 600, due: 600, rate: 50 },
    ]);
  });

  // সবচেয়ে বড় মাসের বার পুরো উচ্চতা পায় এবং বাকি মাসগুলো তার অনুপাতে হয় কিনা যাচাই করি।
  it("Dashboard graph: sizes every bar against the tallest month", () => {
    const view = buildBilledCollected(graph(["Jan", "Feb"], [900, 600], [100, 600]));

    expect(view.months[1].collectedShare + view.months[1].dueShare).toBe(100);
    expect(view.months[0].collectedShare).toBe(75);
    expect(view.months[0].dueShare).toBeCloseTo(8.33, 2);
  });

  // বছরের মোট বিল, আদায়, বাকি এবং আদায়ের হার ঠিক আসে কিনা যাচাই করি।
  it("Dashboard graph: adds up the year's billed, collected, due and collection rate", () => {
    const view = buildBilledCollected(graph(["Jan", "Feb"], [900, 600], [100, 600]));

    expect(view).toMatchObject({ billed: 2200, collected: 1500, due: 700, rate: 68, hasData: true });
  });

  // যে মাসে কোনো বিল নেই তার হার ফাঁকা থাকে, আর পুরো বছর ফাঁকা হলে গ্রাফ ডেটা নেই বলে জানায় কিনা যাচাই করি।
  it("Dashboard graph: leaves the rate empty for a month with no bills and reports a year with none", () => {
    const view = buildBilledCollected(graph(["Jan", "Feb"], [0, 500], [0, 0]));
    const empty = buildBilledCollected(graph(["Jan"], [0], [0]));

    expect(view.months[0]).toMatchObject({ billed: 0, rate: null, collectedShare: 0, dueShare: 0 });
    expect(view.months[1].rate).toBe(100);
    expect(empty).toMatchObject({ hasData: false, rate: null, billed: 0 });
    expect(buildBilledCollected({ months: [], series: [] }).hasData).toBe(false);
  });

  // সিরিজের নাম না মিললে অবস্থান দিয়ে (২য় = পেইড, ৩য় = ডিউ) পড়া হয় কিনা যাচাই করি।
  it("Dashboard graph: reads paid and due by position when the series names differ", () => {
    const view = buildBilledCollected({
      months: ["Jan"],
      series: [
        { name: "মোট", data: [500] },
        { name: "পেইড", data: [300] },
        { name: "ডিউ", data: [200] },
      ],
    });

    expect(view.months[0]).toMatchObject({ collected: 300, due: 200, billed: 500 });
  });

  // বারের নিচের ছোট অঙ্ক সংক্ষিপ্ত আকারে (1.35M, 940K) আসে কিনা যাচাই করি।
  it("Dashboard graph: shortens the amount under a bar", () => {
    expect(formatCompactAmount(1350000)).toBe("1.35M");
    expect(formatCompactAmount(940000)).toBe("940K");
  });
});
