import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import PricingPage from "@/components/marketing/pricing/pricing-page";
import { highestTax, isPopularPlan, slabRange } from "@/components/marketing/pricing/pricing-plans";
import type { PricingTableRow, PublicPlan } from "@/lib/api/public-plans";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, unknown>) => (values ? `${key} ${JSON.stringify(values)}` : key),
    i18n: { language: "en" },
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
};

const rows: PricingTableRow[] = [
  { id: "r1", group: "feature", label_en: "Client management", label_bn: "ক্লায়েন্ট ম্যানেজমেন্ট", plan_ids: ["basic-id", "premium-id"] },
  { id: "r2", group: "feature", label_en: "HR & payroll", label_bn: "এইচআর ও পেরোল", plan_ids: ["premium-id"] },
  { id: "r3", group: "addon", label_en: "OLT integration for ONU", label_bn: "ONU-এর জন্য OLT ইন্টিগ্রেশন", plan_ids: ["premium-id"] },
];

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

    render(<PricingPage plans={[basic, premium]} rows={rows} />);

    const premiumCard = screen.getByRole("article", { name: "Premium" });
    const basicCard = screen.getByRole("article", { name: "Basic" });
    expect(within(premiumCard).getByText("pricing_page.popular")).toBeInTheDocument();
    expect(within(basicCard).queryByText("pricing_page.popular")).not.toBeInTheDocument();
  });

  // কার্ডে প্রথম ধাপের মূল্য বড় করে দেখায়, অন্য ধাপ বাছলে বড় মূল্য বদলায়, আর মূল্যহীন ধাপে "যোগাযোগ করুন" দেখায় কিনা যাচাই করি।
  it("Plan card: shows the first range price, then the picked range price, and contact us for an unpriced range", () => {
    render(<PricingPage plans={[basic, premium]} rows={rows} />);

    const basicCard = screen.getByRole("article", { name: "Basic" });
    expect(within(basicCard).getByText("৳1,000", { selector: ".mkt-plan__price" })).toBeInTheDocument();
    fireEvent.click(within(basicCard).getByRole("radio", { name: /501–1,000/ }));
    expect(within(basicCard).getByText("৳1,500", { selector: ".mkt-plan__price" })).toBeInTheDocument();

    const premiumCard = screen.getByRole("article", { name: "Premium" });
    fireEvent.click(within(premiumCard).getByRole("radio", { name: /501\+/ }));
    expect(within(premiumCard).getByText("pricing_page.contact_price", { selector: ".mkt-plan__price" })).toBeInTheDocument();
  });

  // অর্ডার বাটন ডেমো অনুরোধ পাতায় যায়, কার্ডে শুধু ওই প্ল্যানে টিক দেওয়া সারি (অ্যাড-অন চিহ্নসহ) দেখায়, আর ভ্যাট থাকলে ভ্যাটের নোট দেখায় কিনা যাচাই করি।
  it("Plan card: links Order now to the demo request page, lists the rows ticked for the plan, and shows the VAT note", () => {
    render(<PricingPage plans={[basic, premium]} rows={rows} />);

    const basicCard = screen.getByRole("article", { name: "Basic" });
    expect(within(basicCard).getByRole("link", { name: "pricing_page.order_now" })).toHaveAttribute("href", "/demo-request");
    expect(within(basicCard).getByText("Client management")).toBeInTheDocument();
    expect(within(basicCard).queryByText("HR & payroll")).not.toBeInTheDocument();
    expect(within(screen.getByRole("article", { name: "Premium" })).getByText(/pricing_page\.addon_tag/)).toBeInTheDocument();
    expect(screen.getByText(/pricing_page\.note_tax/)).toHaveTextContent('"percent":5');
  });

  // ভ্যাট না থাকলে ভ্যাটের নোট দেখায় না, আর কোনো প্ল্যান না এলে মূল্য চাওয়ার বার্তা দেখায় কিনা যাচাই করি।
  it("Pricing page: hides the VAT note without tax and shows the ask-for-a-price note without plans", () => {
    const { rerender } = render(<PricingPage plans={[basic]} rows={rows} />);
    expect(screen.queryByText(/pricing_page\.note_tax/)).not.toBeInTheDocument();

    rerender(<PricingPage plans={[]} rows={rows} />);
    expect(screen.getByText("pricing_page.empty")).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });

  // তুলনা-টেবিলে প্ল্যানগুলো কলাম, ফিচার ও অ্যাড-অন আলাদা ভাগে, আর প্রতিটি ঘরে টিক বা ক্রস দেখায় কিনা যাচাই করি।
  it("Comparison table: shows plans as columns, features then add-ons, with a tick or a cross in each cell", () => {
    render(<PricingPage plans={[basic, premium]} rows={rows} />);

    const table = screen.getByRole("table");
    expect(within(within(table).getAllByRole("row")[0]).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["pricing_page.table.feature_column", "Basic", "Premium"]);
    const hr = within(table).getByRole("row", { name: /HR & payroll/ });
    expect(within(hr).getAllByText(/pricing_page\.cell\.(yes|no)/).map((cell) => cell.textContent)).toEqual(["pricing_page.cell.no", "pricing_page.cell.yes"]);
    expect(within(table).getByText("pricing_page.table.addons")).toBeInTheDocument();
  });

  // কোনো সারি না থাকলে তুলনা-টেবিল দেখায় না কিনা যাচাই করি।
  it("Comparison table: hidden when the platform has no rows", () => {
    render(<PricingPage plans={[basic]} rows={[]} />);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
