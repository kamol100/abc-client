import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TooltipProvider } from "@radix-ui/react-tooltip";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NoticeRules, type NoticeRuleRow } from "@/components/notice-authoring/notice-rules";

const mocks = vi.hoisted(() => ({
  rules: [] as unknown[],
  loading: false,
  permissions: ["platform-notices.rules"] as string[],
  mutations: [] as { url: string; body: unknown }[],
}));

vi.mock("@/app/actions", () => ({ useFetch: vi.fn() }));
vi.mock("@/context/app-provider", () => ({
  usePermissions: () => ({ hasPermission: (name: string) => mocks.permissions.includes(name) }),
}));
vi.mock("@/hooks/use-language", () => ({ useLanguage: () => ({ language: "en" }) }));
vi.mock("@/hooks/use-api-query", () => ({
  default: () => ({ data: { data: mocks.rules }, isLoading: mocks.loading }),
}));
vi.mock("@/hooks/use-api-mutation", () => ({
  default: ({ url }: { url: string }) => ({
    isPending: false,
    mutate: (body: unknown) => mocks.mutations.push({ url, body }),
  }),
}));
vi.mock("@/components/form-builder/form-builder", () => ({ default: () => <div data-testid="rule-form" /> }));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, unknown>) => (values ? `${key}|${JSON.stringify(values)}` : key),
    i18n: { language: "en", changeLanguage: vi.fn() },
  }),
}));

function rule(overrides: Partial<NoticeRuleRow>): NoticeRuleRow {
  return {
    key: "renewal_reminder",
    enabled: true,
    severity: "warning",
    show_banner: true,
    show_board: true,
    show_popup: false,
    popup_frequency: "once",
    dismissible: true,
    requires_ack: false,
    blocks_dashboard: false,
    push: true,
    reminder_days: [7, 3, 1],
    title_en: "Your plan ends in {days} days",
    title_bn: "",
    body_en: "Pay {amount_due}",
    body_bn: "",
    cta_label_en: "Pay now",
    cta_label_bn: null,
    receiving_now: 4,
    ...overrides,
  };
}

function renderRules() {
  return render(
    <TooltipProvider>
      <NoticeRules />
    </TooltipProvider>,
  );
}

describe("automatic notice rules page", () => {
  beforeEach(() => {
    mocks.rules = [rule({}), rule({ key: "expired", severity: "critical", blocks_dashboard: true, reminder_days: null, receiving_now: 2 })];
    mocks.loading = false;
    mocks.permissions = ["platform-notices.rules"];
    mocks.mutations = [];
  });

  // প্রতিটি নিয়মের কার্ডে কখন দেখায়, কোথায় দেখায় আর এখন কতজন পাচ্ছে তা দেখা যায় কিনা যাচাই করি।
  it("Notice rules: shows each rule with when it runs, where it shows and how many receive it", () => {
    renderRules();

    const reminder = screen.getByTestId("notice-rule-renewal_reminder");
    expect(within(reminder).getByText('notice_authoring.rules.when.renewal_reminder|{"days":"7, 3, 1"}')).toBeInTheDocument();
    expect(within(reminder).getByText("notice_authoring.summary.banner + notice_authoring.summary.board")).toBeInTheDocument();
    expect(within(reminder).getByText("4")).toBeInTheDocument();
    expect(within(screen.getByTestId("notice-rule-expired")).getByText("notice_authoring.rules.when.expired")).toBeInTheDocument();
  });

  // মেয়াদ শেষের লক কার্ডে বর্তমান পছন্দ বাছাই করা থাকে, আর অন্যটি চাপলে শুধু Expired নিয়মে PUT যায় কিনা যাচাই করি।
  it("Expired lock: marks the saved choice and saves the other one on the expired rule", async () => {
    renderRules();

    const lock = screen.getByRole("radio", { name: "notice_authoring.rules.lock" });
    const banner = screen.getByRole("radio", { name: "notice_authoring.rules.banner_only" });
    expect(lock).toHaveAttribute("aria-checked", "true");
    expect(banner).toHaveAttribute("aria-checked", "false");

    await userEvent.click(lock);
    expect(mocks.mutations).toEqual([]);
    await userEvent.click(banner);
    expect(mocks.mutations).toEqual([{ url: "/notice-rules/expired", body: { blocks_dashboard: false } }]);
  });

  // সুইচ চাপলে নিয়মটি বন্ধ হয়, আর অনুমতি না থাকলে সুইচ, লক কার্ড ও এডিট বাটন কাজ করে না কিনা যাচাই করি।
  it("Notice rules: turns a rule off with its switch, and locks every control without the permission", async () => {
    const { unmount } = renderRules();

    await userEvent.click(screen.getByRole("switch", { name: "notice_authoring.rules.names.renewal_reminder" }));
    expect(mocks.mutations).toEqual([{ url: "/notice-rules/renewal_reminder", body: { enabled: false } }]);
    unmount();

    mocks.permissions = [];
    renderRules();
    expect(screen.getByRole("switch", { name: "notice_authoring.rules.names.renewal_reminder" })).toBeDisabled();
    expect(screen.getByRole("radio", { name: "notice_authoring.rules.banner_only" })).toBeDisabled();
    expect(screen.queryByText("notice_authoring.rules.edit")).not.toBeInTheDocument();
  });
});
