import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CurrentPlanCard from "@/components/subscription/current-plan-card";
import {
  discountMonthsLeft,
  lockedFeatures,
  type MySubscriptionPayload,
  type PlanOption,
} from "@/components/subscription/my-subscription-type";
import PlanOptions from "@/components/subscription/plan-options";
import { mockApi, renderWithClient, stubBrowserApis } from "../form/builder/harness";

vi.mock("@/app/actions", () => ({ useFetch: vi.fn() }));
// The key, followed by the values it was given, so a test can read the numbers in a sentence.
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, unknown>) =>
      values && Object.keys(values).length > 0 ? `${key} ${JSON.stringify(values)}` : key,
    i18n: { language: "en" },
  }),
}));
vi.mock("react-toastify", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const price = { period: "month" as const, full: 1000, discount: 100, tax: 0, tax_percent: 0, total: 900, locked: false };

const clients = { id: "f-clients", key: "clients", name: "Clients", description: "Clients, packages and zones" };
const sms = { id: "f-sms", key: "sms", name: "SMS", description: "Templates, send and queue" };
const olt = { id: "f-olt", key: "olts", name: "OLTs" };

function plan(overrides: Partial<PlanOption>): PlanOption {
  return {
    id: "p-basic",
    name: "Basic",
    description: "Clients, billing and support.",
    highlights: ["Clients, packages, zones"],
    current: true,
    move: "current",
    slab: { position: 1, min_clients: 0, max_clients: 500 },
    slabs: [
      { position: 1, min_clients: 0, max_clients: 500, prices: { month: 1000, year: 10000 } },
      { position: 2, min_clients: 501, max_clients: null, prices: { month: 1500, year: 15000 } },
    ],
    prices: { month: price, year: { ...price, period: "year", full: 10000, discount: 1000, total: 9000 } },
    trial_days: 0,
    features: [clients],
    loses: [],
    ...overrides,
  };
}

const plans = [
  plan({}),
  plan({ id: "p-pro", name: "Professional", current: false, move: "upgrade", trial_days: 14, features: [clients, sms] }),
  plan({ id: "p-max", name: "Pro", current: false, move: "upgrade", features: [clients, sms, olt] }),
];

function payload(overrides: Partial<MySubscriptionPayload> = {}): MySubscriptionPayload {
  return {
    subscription: {
      id: "s-1",
      status: "active",
      price,
      discount: { type: "percent", value: 10, duration: "until", starts_at: "2026-12-01", ends_at: "2099-03-31" },
    } as MySubscriptionPayload["subscription"],
    summary: {
      status: "active",
      state: "active",
      plan_name: "Basic",
      ends_at: "2027-01-01",
      billing_period: "month",
      slab: { position: 1, max_clients: 500 },
      auto_next_slab: true,
    },
    features: [clients],
    can_manage: true,
    usage: { clients: 462, limit: 500 },
    next_slab: { position: 2, min_clients: 501, max_clients: null, price: { ...price, full: 1500, discount: 150, total: 1350 } },
    changes: null,
    ...overrides,
  };
}

describe("subscription page", () => {
  beforeEach(() => {
    stubBrowserApis();
    mockApi((request) => (request.url.includes("my-subscription/plans") ? { success: true, data: { plans, changes: {} } } : undefined));
  });

  // অন্য প্ল্যানের যে ফিচার নিজের প্ল্যানে নেই, সেটি প্রথম যে প্ল্যানে আছে তার নাম সহ একবারই আসে কিনা যাচাই করি।
  it("Plan details: lists each feature the subscriber lacks once, with the first plan that includes it", () => {
    expect(lockedFeatures([clients], plans)).toEqual([
      { feature: sms, plan: "Professional" },
      { feature: olt, plan: "Pro" },
    ]);
    expect(lockedFeatures([clients, sms, olt], plans)).toEqual([]);
  });

  // ছাড়ের বাকি মাস চলতি মাস ধরে গোনা হয়, শেষ তারিখ না থাকলে null, আর শেষ হয়ে গেলে ০ আসে কিনা যাচাই করি।
  it("Discount: counts the months left including this month, none without an end date, 0 once over", () => {
    const today = new Date(2026, 11, 13);

    expect(discountMonthsLeft("2027-03-31", today)).toBe(4);
    expect(discountMonthsLeft("2026-12-31", today)).toBe(1);
    expect(discountMonthsLeft("2026-10-31", today)).toBe(0);
    expect(discountMonthsLeft(null, today)).toBeNull();
  });

  // বর্তমান প্ল্যানের কার্ডে ধাপ, ছাড়ের পট্টি, আর পরের ধাপের দাম সহ বাক্য দেখায় কিনা যাচাই করি।
  it("Current plan: shows the slab, the discount strip and what the next slab costs", () => {
    renderWithClient(<CurrentPlanCard payload={payload()} onPay={() => {}} />);

    expect(screen.getByText('subscription.page.slab_up_to {"slab":1,"count":"500"}')).toBeInTheDocument();
    expect(screen.getByText('subscription.page.discount.amount {"amount":"10%"}')).toBeInTheDocument();
    expect(screen.getByText("subscription.page.discount.stays")).toBeInTheDocument();
    expect(
      screen.getByText((text) =>
        text.includes('subscription.page.usage.left {"count":38,"formatted":"38"}') &&
        text.includes('subscription.page.usage.moves_discount {"client":"501","slab":2,"price":"৳1,500"') &&
        text.includes('"total":"৳1,350"'),
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("subscription.page.auto_on")).toBeInTheDocument();
  });

  // স্বয়ংক্রিয় ধাপ বদল বন্ধ থাকলে বা পরের ধাপ না থাকলে বাক্য সেটাই বলে, আর ছাড় না থাকলে পট্টি আসে না কিনা যাচাই করি।
  it("Current plan: says a client will be refused when the move is off, names the last slab, and hides the strip without a discount", () => {
    const off = payload();
    off.summary = { ...off.summary!, auto_next_slab: false };
    const { unmount } = renderWithClient(<CurrentPlanCard payload={off} onPay={() => {}} />);
    expect(screen.getByText((text) => text.includes('subscription.page.usage.refused {"client":"501"}'))).toBeInTheDocument();
    expect(screen.getByText("subscription.page.auto_off")).toBeInTheDocument();
    unmount();

    const last = payload({ next_slab: null });
    last.subscription = { ...last.subscription!, price: { ...price, discount: 0, total: 1000 } };
    renderWithClient(<CurrentPlanCard payload={last} onPay={() => {}} />);
    expect(screen.getByText((text) => text.includes('subscription.page.usage.last_slab {"limit":"500"}'))).toBeInTheDocument();
    expect(screen.queryByText("subscription.page.discount.stays")).not.toBeInTheDocument();
  });

  // "প্ল্যানের বিস্তারিত দেখুন" চাপলে নিজের ফিচার "আছে" এবং অন্য প্ল্যানের ফিচার সেই প্ল্যানের নাম সহ দেখায় কিনা যাচাই করি।
  it("Plan details: opens on View plan details with included features and locked ones naming their plan", async () => {
    const user = userEvent.setup();
    renderWithClient(<CurrentPlanCard payload={payload()} onPay={() => {}} />);

    expect(screen.queryByText("Clients, packages and zones")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "subscription.page.details.view" }));

    expect(screen.getByText("Clients, packages and zones")).toBeInTheDocument();
    expect(screen.getByText("subscription.page.details.included")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('subscription.page.details.in_plan {"plan":"Professional"}')).toBeInTheDocument());
    expect(screen.getByText('subscription.page.details.in_plan {"plan":"Pro"}')).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "subscription.page.details.hide" })).toBeInTheDocument();
  });

  // প্ল্যান কার্ডে সব ধাপের দাম, নিজের ধাপ চিহ্নিত, আর বার্ষিক বাছলে বার্ষিক দাম দেখায় কিনা যাচাই করি।
  it("Plan cards: show every slab's price with the subscriber's own slab marked, and yearly prices on Yearly", async () => {
    const user = userEvent.setup();
    renderWithClient(
      <PlanOptions clients={462} currentPeriod="month" paidUntil="2027-01-01" canManage inGoodStanding onInvoice={() => {}} />,
    );

    await waitFor(() => expect(screen.getAllByText('subscription.page.ladder.range {"from":"0","to":"500"}')).toHaveLength(3));
    expect(screen.getByText('subscription.page.prices_for {"count":462,"formatted":"462"}')).toBeInTheDocument();
    expect(document.querySelectorAll('li[aria-current="true"]')).toHaveLength(3);
    expect(screen.getAllByText("৳1,500")).toHaveLength(3);
    expect(screen.getByRole("button", { name: "subscription.page.current_cta" })).toBeDisabled();
    expect(screen.getByRole("button", { name: 'subscription.page.upgrade_to {"plan":"Professional"}' })).toBeEnabled();
    expect(screen.getByRole("button", { name: 'subscription.page.try_plan {"plan":"Professional","days":14}' })).toBeInTheDocument();

    // A year at ten months' price on every plan: the toggle says so.
    await user.click(screen.getByRole("radio", { name: "subscription.page.period_year_free" }));
    expect(screen.getAllByText("৳15,000")).toHaveLength(3);
  });
});
