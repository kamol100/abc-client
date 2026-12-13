import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SubscriptionBanner from "@/components/subscription/subscription-banner";
import type { SubscriptionSummary } from "@/types/app";

const DISMISS_STORAGE_KEY = "subscription-banner-dismissed";

const subscriptionState = vi.hoisted(() => ({
  current: null as SubscriptionSummary | null,
}));

const profileState = vi.hoisted(() => ({
  companyId: "company-a",
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, unknown>) => {
      if (!values) return key;
      const details = Object.entries(values)
        .map(([name, value]) => `${name}=${String(value)}`)
        .join(",");
      return `${key}|${details}`;
    },
  }),
}));

vi.mock("framer-motion", () => ({
  useReducedMotion: () => false,
}));

vi.mock("@/context/app-provider", () => ({
  useSubscription: () => ({ subscription: subscriptionState.current, setSubscription: vi.fn() }),
  useProfile: () => ({
    profile: {
      id: "user",
      name: "User",
      status: 1,
      company: { uuid: profileState.companyId, name: "Company" },
    },
    setProfile: vi.fn(),
    updateProfile: vi.fn(),
  }),
}));

vi.mock("@/components/my-button", () => ({
  default: ({
    url,
    onClick,
    children,
    "aria-label": ariaLabel,
  }: {
    url?: string;
    onClick?: () => void;
    children?: ReactNode;
    "aria-label"?: string;
  }) =>
    url ? (
      <a href={url} aria-label={ariaLabel}>
        {children}
      </a>
    ) : (
      <button type="button" aria-label={ariaLabel} onClick={onClick}>
        {children}
      </button>
    ),
}));

function summary(overrides: Partial<SubscriptionSummary> = {}): SubscriptionSummary {
  return {
    status: "active",
    state: "active",
    plan_name: "Basic",
    plan_id: "plan",
    ends_at: "2026-10-09",
    grace_days: 4,
    grace_ends_at: "2026-10-13",
    days_remaining: null,
    due_amount: 0,
    today: "2026-10-10",
    read_only_features: [],
    disabled_features: [],
    ...overrides,
  };
}

describe("SubscriptionBanner", () => {
  beforeEach(() => {
    localStorage.clear();
    subscriptionState.current = null;
    profileState.companyId = "company-a";
  });

  // সাবস্ক্রিপশন, প্ল্যান ও ফিচার যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «stays hidden while the subscription is active or missing»।
  it("Subscription banner: stays hidden while the subscription is active or missing", () => {
    subscriptionState.current = summary();
    const { container, rerender } = render(<SubscriptionBanner />);
    expect(container).toBeEmptyDOMElement();

    subscriptionState.current = null;
    rerender(<SubscriptionBanner />);
    expect(container).toBeEmptyDOMElement();
  });

  // সাবস্ক্রিপশন, প্ল্যান ও ফিচার যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows the grace warning with the plan, remaining days, and amount due»।
  it("Subscription banner: shows the grace warning with the plan, remaining days, and amount due", async () => {
    subscriptionState.current = summary({
      status: "active",
      state: "grace",
      days_remaining: 3,
      due_amount: 1000,
    });

    render(<SubscriptionBanner />);

    expect(await screen.findByRole("status")).toHaveTextContent(
      "subscription.banner.grace|plan=Basic,days=3,amount=1,000",
    );
    expect(screen.getByRole("link", { name: "subscription.banner.view" })).toHaveAttribute(
      "href",
      "/subscription",
    );
  });

  // সাবস্ক্রিপশন, প্ল্যান ও ফিচার যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «uses the singular day label and a today message when no days remain»।
  it("Subscription banner: uses the singular day label and a today message when no days remain", async () => {
    subscriptionState.current = summary({
      state: "grace",
      days_remaining: 1,
      due_amount: 500,
    });
    const { rerender } = render(<SubscriptionBanner />);
    expect(await screen.findByRole("status")).toHaveTextContent(
      "subscription.banner.grace_one|plan=Basic,days=1,amount=500",
    );

    subscriptionState.current = summary({
      state: "grace",
      days_remaining: 0,
      due_amount: 500,
    });
    rerender(<SubscriptionBanner />);
    expect(await screen.findByRole("status")).toHaveTextContent(
      "subscription.banner.grace_today|plan=Basic,days=0,amount=500",
    );
  });

  // সাবস্ক্রিপশন, প্ল্যান ও ফিচার যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows the expired warning instead of the grace warning»।
  it("Subscription banner: shows the expired warning instead of the grace warning", async () => {
    subscriptionState.current = summary({
      status: "expired",
      state: "expired",
      days_remaining: 2,
      due_amount: 1000,
      read_only_features: ["billing"],
      disabled_features: ["sms"],
    });

    render(<SubscriptionBanner />);

    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("subscription.banner.expired|amount=1,000");
    expect(status).not.toHaveTextContent("subscription.banner.grace");
  });

  // সাবস্ক্রিপশন, প্ল্যান ও ফিচার যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «dismisses the current alert until the next calendar day and keeps the other alert»।
  it("Subscription banner: dismisses the current alert until the next calendar day and keeps the other alert", async () => {
    subscriptionState.current = summary({
      state: "grace",
      days_remaining: 3,
      due_amount: 1000,
    });

    const { rerender } = render(<SubscriptionBanner />);
    fireEvent.click(await screen.findByRole("button", { name: "subscription.banner.close" }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(localStorage.getItem(DISMISS_STORAGE_KEY)).toContain("company-a:grace");

    subscriptionState.current = summary({
      status: "expired",
      state: "expired",
      due_amount: 1000,
    });
    rerender(<SubscriptionBanner />);
    expect(await screen.findByRole("status")).toHaveTextContent("subscription.banner.expired");

    fireEvent.click(screen.getByRole("button", { name: "subscription.banner.close" }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    subscriptionState.current = summary({
      status: "expired",
      state: "expired",
      due_amount: 1000,
      today: "2026-10-11",
    });
    rerender(<SubscriptionBanner />);
    expect(await screen.findByRole("status")).toHaveTextContent("subscription.banner.expired");
  });

  // সাবস্ক্রিপশন, প্ল্যান ও ফিচার যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps a dismissal scoped to the company»।
  it("Subscription banner: keeps a dismissal scoped to the company", async () => {
    localStorage.setItem(
      DISMISS_STORAGE_KEY,
      JSON.stringify({ "company-a:expired": "2026-10-10" }),
    );
    subscriptionState.current = summary({
      status: "expired",
      state: "expired",
      due_amount: 1000,
    });

    const { container, rerender } = render(<SubscriptionBanner />);
    expect(container).toBeEmptyDOMElement();

    profileState.companyId = "company-b";
    rerender(<SubscriptionBanner />);
    expect(await screen.findByRole("status")).toHaveTextContent("subscription.banner.expired");
  });
  // স্বয়ংক্রিয় পরের ধাপ বন্ধ আর ক্লায়েন্ট সীমার ৮০% পার হলে সীমার সতর্কতা দেখায় কিনা যাচাই করি।
  it("Subscription banner: warns near the client limit when the automatic move is off", async () => {
    subscriptionState.current = summary({
      warned_percent: 80,
      auto_next_slab: false,
      slab: { position: 1, max_clients: 500 },
    });

    render(<SubscriptionBanner />);

    expect(await screen.findByRole("status")).toHaveTextContent("subscription.banner.limit|percent=80,limit=500");
  });

  // স্বয়ংক্রিয় পরের ধাপ চালু থাকলে বা সীমা না থাকলে সীমার সতর্কতা দেখায় না কিনা যাচাই করি।
  it("Subscription banner: stays hidden near the limit when the automatic move is on or there is no limit", () => {
    subscriptionState.current = summary({
      warned_percent: 95,
      auto_next_slab: true,
      slab: { position: 1, max_clients: 500 },
    });
    const { container, rerender } = render(<SubscriptionBanner />);
    expect(container).toBeEmptyDOMElement();

    subscriptionState.current = summary({
      warned_percent: 95,
      auto_next_slab: false,
      slab: { position: 1, max_clients: null },
    });
    rerender(<SubscriptionBanner />);
    expect(container).toBeEmptyDOMElement();
  });

  // ব্যানার প্রথম রেন্ডারেই দেখা যায় (পরে এসে নিচের অংশ ঠেলে দেয় না), আর আজ বন্ধ করা থাকলে প্রথম রেন্ডারেই লুকানো থাকে কিনা যাচাই করি।
  it("Subscription banner: is decided on the first render, shown when due and hidden when dismissed today", () => {
    subscriptionState.current = summary({ state: "grace", days_remaining: 3, due_amount: 1000 });

    const shown = render(<SubscriptionBanner />);
    expect(screen.getByRole("status")).toBeInTheDocument();
    shown.unmount();

    localStorage.setItem(DISMISS_STORAGE_KEY, JSON.stringify({ "company-a:grace": "2026-10-10" }));
    const { container } = render(<SubscriptionBanner />);
    expect(container).toBeEmptyDOMElement();
  });
});
