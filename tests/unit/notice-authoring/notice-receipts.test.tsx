import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { noticeAuthorConfig } from "@/components/notice-authoring/notice-authoring-type";
import { NoticeReceipts } from "@/components/notice-authoring/notice-receipts";

const mocks = vi.hoisted(() => ({
  row: {} as Record<string, unknown>,
  receipts: {} as Record<string, unknown>,
}));

vi.mock("@/app/actions", () => ({ useFetch: vi.fn() }));
vi.mock("@/context/app-provider", () => ({ usePermissions: () => ({ hasPermission: () => false }) }));
vi.mock("@/hooks/use-language", () => ({ useLanguage: () => ({ language: "en" }) }));
vi.mock("@/hooks/use-api-query", () => ({
  default: ({ url }: { url: string }) => ({
    data: { data: url.endsWith("/receipts") ? mocks.receipts : mocks.row },
    isLoading: false,
  }),
}));
vi.mock("@/components/notice-authoring/notice-confirm-action", () => ({ NoticeConfirmAction: () => null }));
vi.mock("@/components/stat-chips", () => ({ default: () => null }));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, unknown>) => (values ? `${key}|${JSON.stringify(values)}` : key),
    i18n: { language: "en" },
  }),
}));

const row = {
  id: "n-1",
  audience: "my_clients",
  title_en: "Outage",
  title_bn: null,
  display_status: "active",
  requires_ack: false,
  sms: true,
  show_banner: true,
  show_board: true,
  show_popup: false,
  targets: [],
  starts_at: null,
  ends_at: null,
};
const receipts = { reach: { accounts: 0, clients: 2 }, seen: 0, acknowledged: 0, accounts: [], people: [] };

function show(delivery: unknown, overrides: Record<string, unknown> = {}) {
  mocks.row = { ...row, ...overrides };
  mocks.receipts = { ...receipts, delivery };

  return render(<NoticeReceipts author={noticeAuthorConfig("company")} id="n-1" />);
}

describe("notice receipts: SMS delivery", () => {
  beforeEach(() => {
    mocks.row = row;
    mocks.receipts = receipts;
  });

  // ব্যালেন্স না কুলানোয় এসএমএস না গেলে লেখককে কারণ সহ সতর্কবার্তা দেখায় কিনা যাচাই করি।
  it("Notice receipts: warns the author when no SMS went out because the balance did not cover it", () => {
    show({ push: null, sms: { status: "failed", sent: 0, reason: "insufficient_balance" } });

    const line = screen.getByRole("alert");
    expect(line).toHaveTextContent("notice_authoring.delivery.sms_failed.insufficient_balance");
  });

  // এসএমএস গেলে কতজনের জন্য কিউ হয়েছে দেখায়, আর এখনো না গেলে তা বলে কিনা যাচাই করি।
  it("Notice receipts: says how many SMS were queued, or that the SMS has not gone out yet", () => {
    const { unmount } = show({ push: null, sms: { status: "sent", sent: 2, reason: null } });
    expect(screen.getByTestId("notice-sms-delivery")).toHaveTextContent('notice_authoring.delivery.sms_sent|{"count":2}');
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    unmount();

    show({ push: null, sms: null });
    expect(screen.getByTestId("notice-sms-delivery")).toHaveTextContent("notice_authoring.delivery.sms_waiting");
  });

  // এসএমএস ছাড়া নোটিশে এসএমএসের লাইন আসে না কিনা যাচাই করি।
  it("Notice receipts: shows no SMS line for a notice that sends no SMS", () => {
    show({ push: null, sms: null }, { sms: false });

    expect(screen.queryByTestId("notice-sms-delivery")).not.toBeInTheDocument();
  });
});
