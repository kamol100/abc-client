import { fireEvent, render, screen } from "@testing-library/react";
import type { ColumnDef } from "@tanstack/react-table";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HelpVideoStats } from "@/components/help/admin/video-stats";

const state = vi.hoisted(() => ({
  permissions: new Set<string>(),
  queries: {} as Record<string, { params?: Record<string, unknown>; enabled?: boolean }>,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, unknown>) => (values ? `${key} ${JSON.stringify(values)}` : key),
    i18n: { language: "en" },
  }),
}));

vi.mock("@/context/app-provider", () => ({
  usePermissions: () => ({ hasPermission: (name: string) => state.permissions.has(name) }),
}));

vi.mock("@/components/controls/date-range-input", () => ({ DateRangeInput: () => null }));
vi.mock("@/components/stat-chips", () => ({
  default: ({ items }: { items: { key: string; amount: number }[] }) => (
    <ul>{items.map((item) => <li key={item.key}>{`${item.key}:${item.amount}`}</li>)}</ul>
  ),
}));

// The table draws its title and each row's cells, enough to click a tutorial.
vi.mock("@/components/data-table/data-table", () => ({
  DataTable: ({ data, columns, toolbar }: { data: unknown[]; columns: ColumnDef<unknown>[]; toolbar: { title?: ReactNode } }) => (
    <section>
      <h2>{toolbar.title}</h2>
      {data.map((row, index) => (
        <div key={index}>
          {columns.map((column, at) => typeof column.cell === "function"
            ? <span key={at}>{(column.cell as (context: unknown) => ReactNode)({ row: { original: row, index } })}</span>
            : null)}
        </div>
      ))}
    </section>
  ),
}));

const tutorial = {
  id: "clients.video-create", slug: "clients/video-create", title: "Create a client", category: "Clients", status: "published",
  duration_seconds: 120, views: 9, viewers: 4, tenants: 2, watched_seconds: 600, average_seconds: 150, completion_rate: 50, last_watched_at: null,
};

vi.mock("@/hooks/use-api-query", () => ({
  default: (options: { url: string; params?: Record<string, unknown>; enabled?: boolean }) => {
    state.queries[options.url] = options;
    const data = options.url === "platform-help-admin/video-stats"
      ? { data: { summary: { views: 9, viewers: 4, tenants: 2, watched_seconds: 600 }, tutorials: [tutorial] } }
      : { data: { data: [], pagination: { total: 0 } } };
    return { data, isLoading: false, isFetching: false, error: null, setCurrentPage: vi.fn() };
  },
}));

describe("Tutorial statistics page", () => {
  beforeEach(() => {
    state.permissions = new Set();
    state.queries = {};
  });

  // অনুমতি না থাকলে পরিসংখ্যান দেখা যায় না এবং কোনো তালিকা আনা হয় না কিনা যাচাই।
  it("Tutorial statistics without the statistics permission: shows the forbidden message and loads nothing", () => {
    render(<HelpVideoStats />);

    expect(screen.getByRole("alert").textContent).toBe("platform_support.errors.forbidden");
    expect(state.queries["platform-help-admin/video-stats"]?.enabled).toBe(false);
  });

  // জনপ্রিয় টিউটোরিয়াল ও সারাংশ দেখায়, আর একটি টিউটোরিয়াল বাছলে স্টাফ ট্যাব খোলে ও সেই টিউটোরিয়াল দিয়ে তালিকা আনা হয় কিনা যাচাই।
  it("Tutorial statistics for an ISPTIK help admin: shows the summary and opens the staff who watched a picked tutorial", () => {
    state.permissions = new Set([
      "platform-help-admin.video-stats.access",
      "platform-help-admin.video-stats.tenants",
      "platform-help-admin.video-stats.viewers",
    ]);
    render(<HelpVideoStats />);

    expect(screen.getByText("viewers:4")).toBeTruthy();
    expect(screen.getByText("minutes:10")).toBeTruthy();
    expect(state.queries["platform-help-admin/video-stats"]?.params).toEqual({ locale: "en" });
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "help.stats.tabs.tutorials", "help.stats.tabs.tenants", "help.stats.tabs.staff",
    ]);

    fireEvent.click(screen.getByRole("button", { name: "Create a client" }));

    expect(screen.getByRole("tab", { selected: true }).textContent).toBe("help.stats.tabs.staff");
    expect(state.queries["platform-help-admin/video-stats/viewers"]?.params).toEqual({ article: "clients.video-create" });
    expect(state.queries["platform-help-admin/video-stats/tenants"]?.params).toEqual({ article: "clients.video-create" });
    expect(screen.getAllByText('help.stats.for_tutorial {"title":"Create a client"}').length).toBeGreaterThan(0);
  });
});
