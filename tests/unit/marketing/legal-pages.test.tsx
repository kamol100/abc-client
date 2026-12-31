import { render, screen, within } from "@testing-library/react";
import i18next from "i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PublicFooter from "@/app/(public)/public-footer";
import LegalPage from "@/components/marketing/legal/legal-page";
import { isPublicPathname } from "@/lib/auth/public-routes";
import { resources } from "@/lib/i18n/resources";
import { BUSINESS, LEGAL_PAGES } from "@/lib/marketing/business";

// The pages are all text: they are read from the real language files, in the language a test picks.
const i18n = i18next.createInstance();
i18n.init({ resources, lng: "en", fallbackLng: "en", interpolation: { escapeValue: false }, initImmediate: false });

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: i18n.t.bind(i18n), i18n }),
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

vi.mock("next/navigation", () => ({ usePathname: () => "/home" }));

const company = vi.hoisted(() => ({ value: {} as Record<string, string | undefined> }));
vi.mock("@/context/company-provider", () => ({
  useCompany: () => ({ company: company.value, logoUrl: "/logo.svg" }),
}));

type Section = { title: string; body?: string[]; list?: string[] };
const legal = (lang: "en" | "bn") => (resources[lang].translation as unknown as { legal: Record<string, { title: string; sections: Section[] }> }).legal;

/** The outline of a value: its keys and list lengths, without the words. */
const shape = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(shape)
    : value && typeof value === "object"
      ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v)]))
      : "text";

beforeEach(() => {
  company.value = {};
  i18n.changeLanguage("en");
});

describe("Policy pages", () => {
  // চারটি নীতিমালার পাতা সাইন ইন ছাড়াই খোলা যায়, কিন্তু ড্যাশবোর্ড খোলা যায় না, তা যাচাই করি।
  it("Policy page addresses: open without signing in", () => {
    expect(LEGAL_PAGES.map((p) => p.href)).toEqual([
      "/terms-and-conditions",
      "/return-and-refund-policy",
      "/privacy-policy",
      "/delivery-policy",
    ]);
    for (const page of LEGAL_PAGES) expect(isPublicPathname(page.href), page.href).toBe(true);
    expect(isPublicPathname("/dashboard")).toBe(false);
  });

  // প্রতিটি নীতিমালা ইংরেজি ও বাংলায় একই কাঠামোয় (একই অনুচ্ছেদ ও তালিকার সংখ্যা) লেখা আছে এবং কোনো লেখা ফাঁকা নয়, তা যাচাই করি।
  it.each(LEGAL_PAGES.map((p) => p.id))("%s policy - English and Bangla: the same sections and lists, none empty", (id) => {
    const en = legal("en")[id];
    const bn = legal("bn")[id];
    expect(shape(bn)).toEqual(shape(en));
    expect(en.sections.length).toBeGreaterThanOrEqual(5);
    for (const text of [en, bn]) {
      for (const section of text.sections) {
        expect(section.title.trim()).not.toBe("");
        const lines = [...(section.body ?? []), ...(section.list ?? [])];
        expect(lines.length, section.title).toBeGreaterThan(0);
        for (const line of lines) expect(line.trim()).not.toBe("");
      }
    }
  });

  // রিফান্ড নীতির পাতায় শিরোনাম, ক্রমিক নম্বরসহ সব অনুচ্ছেদ, অন্য তিন নীতির লিংক এবং শেষে ব্যবসার ঠিকানা, ফোন ও ট্রেড লাইসেন্স দেখায় কি না যাচাই করি।
  it("Return & Refund Policy page: numbered sections, links to the other policies, and the business details at the end", () => {
    render(<LegalPage page="refund" />);
    const sections = legal("en").refund.sections;

    expect(screen.getByRole("heading", { level: 1, name: "Return & Refund Policy" })).toBeInTheDocument();
    sections.forEach((section, index) => {
      expect(screen.getByRole("heading", { level: 2, name: `${index + 1}. ${section.title}` })).toBeInTheDocument();
    });
    expect(screen.getByText(sections[0].body![0])).toBeInTheDocument();

    const index = screen.getByRole("navigation", { name: "Policy pages" });
    expect(within(index).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(LEGAL_PAGES.map((p) => p.href));
    expect(within(index).getByRole("link", { name: "Return & Refund Policy" })).toHaveAttribute("aria-current", "page");
    expect(within(index).getByRole("link", { name: "Privacy Policy" })).not.toHaveAttribute("aria-current");

    const contact = screen.getByRole("heading", { level: 2, name: `${sections.length + 1}. Contact us` }).closest("section")!;
    expect(within(contact).getByText("House-16, Road-4, Block-A, Banasree, Dhaka 1219, Bangladesh")).toBeInTheDocument();
    expect(within(contact).getByRole("link", { name: BUSINESS.phone })).toHaveAttribute("href", `tel:${BUSINESS.phone}`);
    expect(within(contact).getByText("TRAD/DNCC/048078/2025")).toBeInTheDocument();
  });

  // বাংলা ভাষায় পাতাটি বাংলা শিরোনাম ও বাংলা ঠিকানা (পোস্টাল কোডসহ) দেখায় কি না যাচাই করি।
  it("Privacy Policy page in Bangla: Bangla title, sections and address with the postal code", () => {
    i18n.changeLanguage("bn");
    render(<LegalPage page="privacy" />);

    expect(screen.getByRole("heading", { level: 1, name: "গোপনীয়তা নীতি" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: `1. ${legal("bn").privacy.sections[0].title}` })).toBeInTheDocument();
    expect(screen.getByText(/ঢাকা ১২১৯/)).toBeInTheDocument();
  });
});

describe("Marketing footer", () => {
  // প্ল্যাটফর্মের নিজের সাইটে ফুটারে ঠিকানার উপরে Webgen Solutions-এর লিংক, পোস্টাল কোডসহ ঠিকানা, যোগাযোগ নম্বর, ট্রেড লাইসেন্স নম্বর এবং চার নীতিমালার লিংক দেখায় কি না যাচাই করি।
  it("Platform site: Webgen Solutions link, business address with postal code, contact number, trade licence number and the four policy links", () => {
    render(<PublicFooter platform />);

    expect(screen.getByText("House-16, Road-4, Block-A, Banasree, Dhaka 1219, Bangladesh")).toBeInTheDocument();
    const owner = screen.getByRole("link", { name: "Webgen Solutions" });
    expect(owner).toHaveAttribute("href", "https://webgenbd.com");
    expect(owner).toHaveAttribute("target", "_blank");
    expect(owner.compareDocumentPosition(screen.getByText(/Banasree/)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("link", { name: "01973611422" })).toHaveAttribute("href", "tel:01973611422");
    expect(screen.getByText(/TRAD\/DNCC\/048078\/2025/)).toBeInTheDocument();

    const policies = screen.getByRole("navigation", { name: "Policies" });
    expect(within(policies).getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Terms & Conditions", "/terms-and-conditions"],
      ["Return & Refund Policy", "/return-and-refund-policy"],
      ["Privacy Policy", "/privacy-policy"],
      ["Delivery Policy", "/delivery-policy"],
    ]);
  });

  // কোনো আইএসপির নিজস্ব সাবডোমেইনে ফুটারে সেই আইএসপির যোগাযোগ দেখায়; প্ল্যাটফর্মের ঠিকানা, ট্রেড লাইসেন্স ও নীতিমালার লিংক দেখায় না, তা যাচাই করি।
  it("An ISP's own site: that ISP's contact, without the platform's address, trade licence or policy links", () => {
    company.value = { name: "Skyline Net", address: "Mirpur 10, Dhaka", phone: "01711 000000", email: "info@skyline.test" };
    render(<PublicFooter />);

    expect(screen.getByText("Mirpur 10, Dhaka")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "01711 000000" })).toHaveAttribute("href", "tel:01711000000");
    expect(screen.getByRole("link", { name: "info@skyline.test" })).toBeInTheDocument();
    expect(screen.queryByText(/TRAD\/DNCC/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Banasree/)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Webgen Solutions" })).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Policies" })).not.toBeInTheDocument();
  });

  // কোনো যোগাযোগের তথ্য না থাকা আইএসপির সাইটে ফুটারে যোগাযোগের অংশই থাকে না, তা যাচাই করি।
  it("An ISP's own site with no contact details: no contact block", () => {
    render(<PublicFooter />);
    expect(screen.queryByRole("heading", { name: "Contact" })).not.toBeInTheDocument();
    expect(screen.queryByText(/TRAD\/DNCC/)).not.toBeInTheDocument();
  });
});
