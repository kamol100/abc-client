import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import PricingPage from "@/components/marketing/pricing/pricing-page";
import { highestTax, isPopularPlan, slabRange } from "@/components/marketing/pricing/pricing-plans";
import type { PublicPlan } from "@/lib/api/public-plans";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, unknown>) => (values ? `${key} ${JSON.stringify(values)}` : key),
  }),
  Trans: ({ i18nKey }: { i18nKey: string }) => i18nKey,
}));

vi.mock("next/link", () => ({
  default: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className}>{children}</a>
  ),
}));

const basic: PublicPlan = {
  id: "basic-id",
  name: "Basic",
  description: null,
  tax_percent: 0,
  slabs: [
    { min_clients: 0, max_clients: 500, monthly_price: 1000 },
    { min_clients: 501, max_clients: 1000, monthly_price: 1500 },
  ],
  features: [{ key: "clients", name: "Clients" }],
};

const premium: PublicPlan = {
  id: "premium-id",
  name: "Premium",
  description: null,
  tax_percent: 5,
  slabs: [
    { min_clients: 0, max_clients: 500, monthly_price: 2000 },
    { min_clients: 501, max_clients: null, monthly_price: null },
  ],
  features: [],
};

describe("Pricing page", () => {
  // শূন্য থেকে শুরু হওয়া ধাপ ১ থেকে লেখা হয়, ঊর্ধ্বসীমা না থাকলে "+" দেখায়, আর সর্বোচ্চ ভ্যাট বের হয় কিনা যাচাই করি।
  it("Pricing helpers: show a range from 1, an open range with a plus, and the highest tax", () => {
    expect(slabRange({ min_clients: 0, max_clients: 500, monthly_price: 1000 })).toBe("1–500");
    expect(slabRange({ min_clients: 8001, max_clients: 12000, monthly_price: 9000 })).toBe("8,001–12,000");
    expect(slabRange({ min_clients: 12001, max_clients: null, monthly_price: null })).toBe("12,001+");
    expect(highestTax([basic, premium])).toBe(5);
    expect(highestTax([])).toBe(0);
  });

  // শুধু Premium প্ল্যানে (নাম যেভাবেই লেখা হোক) "সবচেয়ে জনপ্রিয়" ব্যাজ যায় কিনা যাচাই করি।
  it("Most popular badge: goes on the Premium plan only", () => {
    expect(isPopularPlan({ name: " premium " })).toBe(true);
    expect(isPopularPlan({ name: "Standard" })).toBe(false);

    render(<PricingPage plans={[basic, premium]} />);

    const premiumCard = screen.getByRole("article", { name: "Premium" });
    const basicCard = screen.getByRole("article", { name: "Basic" });
    expect(within(premiumCard).getByText("pricing_page.popular")).toBeInTheDocument();
    expect(within(basicCard).queryByText("pricing_page.popular")).not.toBeInTheDocument();
  });

  // কার্ডে প্রথম ধাপের মূল্য বড় করে দেখায়, অন্য ধাপ বাছলে বড় মূল্য বদলায়, আর মূল্যহীন ধাপে "যোগাযোগ করুন" দেখায় কিনা যাচাই করি।
  it("Plan card: shows the first range price, then the picked range price, and contact us for an unpriced range", () => {
    render(<PricingPage plans={[basic, premium]} />);

    const basicCard = screen.getByRole("article", { name: "Basic" });
    expect(within(basicCard).getByText("৳1,000", { selector: ".mkt-plan__price" })).toBeInTheDocument();
    fireEvent.click(within(basicCard).getByRole("radio", { name: /501–1,000/ }));
    expect(within(basicCard).getByText("৳1,500", { selector: ".mkt-plan__price" })).toBeInTheDocument();

    const premiumCard = screen.getByRole("article", { name: "Premium" });
    fireEvent.click(within(premiumCard).getByRole("radio", { name: /501\+/ }));
    expect(within(premiumCard).getByText("pricing_page.contact_price", { selector: ".mkt-plan__price" })).toBeInTheDocument();
  });

  // অর্ডার বাটন ডেমো অনুরোধ পাতায় যায়, ফিচার তালিকা দেখায়, আর কোনো প্ল্যানে ভ্যাট থাকলে ভ্যাটের নোট দেখায় কিনা যাচাই করি।
  it("Plan card: links Order now to the demo request page, lists features, and shows the VAT note", () => {
    render(<PricingPage plans={[basic, premium]} />);

    const basicCard = screen.getByRole("article", { name: "Basic" });
    expect(within(basicCard).getByRole("link", { name: "pricing_page.order_now" })).toHaveAttribute("href", "/demo-request");
    expect(within(basicCard).getByText("Clients")).toBeInTheDocument();
    expect(within(screen.getByRole("article", { name: "Premium" })).getByText("pricing_page.no_features")).toBeInTheDocument();
    expect(screen.getByText(/pricing_page\.note_tax/)).toHaveTextContent('"percent":5');
  });

  // ভ্যাট না থাকলে ভ্যাটের নোট দেখায় না, আর কোনো প্ল্যান না এলে মূল্য চাওয়ার বার্তা দেখায় কিনা যাচাই করি।
  it("Pricing page: hides the VAT note without tax and shows the ask-for-a-price note without plans", () => {
    const { rerender } = render(<PricingPage plans={[basic]} />);
    expect(screen.queryByText(/pricing_page\.note_tax/)).not.toBeInTheDocument();

    rerender(<PricingPage plans={[]} />);
    expect(screen.getByText("pricing_page.empty")).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });
});
