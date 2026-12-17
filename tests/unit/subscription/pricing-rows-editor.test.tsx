import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PricingRowsEditor from "@/components/subscription/pricing-page/pricing-rows-editor";
import {
  countChangedRows,
  marketingPricingUrl,
  moveRow,
  newRowKey,
  savePayload,
  toggleTick,
  type PricingRow,
} from "@/components/subscription/pricing-page/pricing-rows-type";

const mutate = vi.hoisted(() => vi.fn());
const access = vi.hoisted(() => ({ edit: true }));
const queryOptions = vi.hoisted(() => ({ last: null as null | Record<string, unknown> }));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, unknown>) => (values ? `${key} ${JSON.stringify(values)}` : key),
    i18n: { language: "en" },
  }),
}));

vi.mock("react-toastify", () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock("@/context/app-provider", () => ({
  usePermissions: () => ({ hasPermission: (name: string) => name === "pricing-features.access" || (name === "pricing-features.edit" && access.edit) }),
}));

const ROWS: PricingRow[] = [
  { id: "f1", label_en: "Client management", label_bn: "ক্লায়েন্ট ম্যানেজমেন্ট", group: "feature", is_visible: true, plan_ids: ["basic", "premium"] },
  { id: "f2", label_en: "HR & payroll", label_bn: "এইচআর ও পেরোল", group: "feature", is_visible: true, plan_ids: ["premium"] },
  { id: "a1", label_en: "OLT integration for ONU", label_bn: "ONU-এর জন্য OLT ইন্টিগ্রেশন", group: "addon", is_visible: true, plan_ids: ["basic", "premium"] },
];

vi.mock("@/hooks/use-api-query", () => ({
  default: (options: Record<string, unknown>) => (queryOptions.last = options) && ({
    data: { data: { plans: [{ id: "basic", name: "Basic" }, { id: "premium", name: "Premium" }], rows: ROWS } },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

vi.mock("@/hooks/use-api-mutation", () => ({ default: () => ({ mutate, isPending: false }) }));

function renderEditor() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PricingRowsEditor />
    </QueryClientProvider>,
  );
}

describe("Pricing page rows", () => {
  beforeEach(() => {
    mutate.mockReset();
    access.edit = true;
  });

  // সেভের পরে নতুন ডেটা যে কী-তে লেখা হয়, টেবিল সেই কী থেকেই পড়ে কিনা (পেজ নম্বর ছাড়া) যাচাই করি।
  it("Save: the table reads the cache key the save writes to", () => {
    renderEditor();
    expect(queryOptions.last).toMatchObject({ queryKey: ["pricing-features"], pagination: false });
  });

  // একটি সারি শুধু নিজের গ্রুপের ভেতরে সরে, অন্য গ্রুপের সারির জায়গায় সরানো যায় না কিনা যাচাই করি।
  it("Move row: moves inside its own group only", () => {
    expect(moveRow(ROWS, "f2", "f1").map((row) => row.id)).toEqual(["f2", "f1", "a1"]);
    expect(moveRow(ROWS, "a1", "f1")).toBe(ROWS);
  });

  // টিক দেওয়া-তোলা, বদলানো সারির গণনা (সরানো, লুকানো, মুছে ফেলা, নতুন) আর সেভের পে-লোডে নতুন সারির id null যায় কিনা যাচাই করি।
  it("Draft: toggles ticks, counts changed rows, and sends new rows without an id", () => {
    const ticked = toggleTick(ROWS, "f2", "basic");
    expect(ticked[1].plan_ids).toEqual(["premium", "basic"]);
    expect(countChangedRows(ticked, ROWS, ["basic", "premium"])).toBe(1);
    expect(countChangedRows(moveRow(ROWS, "f2", "f1"), ROWS, ["basic", "premium"])).toBe(2);
    expect(countChangedRows(ROWS.slice(1), ROWS, ["basic", "premium"])).toBe(1);
    // A tick for a plan that is not a column today does not count.
    expect(countChangedRows(toggleTick(ROWS, "f2", "hidden-plan"), ROWS, ["basic", "premium"])).toBe(0);

    const added: PricingRow = { id: newRowKey(), label_en: " Network diagram ", label_bn: "নেটওয়ার্ক ডায়াগ্রাম", group: "feature", is_visible: true, plan_ids: [] };
    const payload = savePayload([...ROWS, added]);
    expect(payload.rows.map((row) => row.id)).toEqual(["f1", "f2", null, "a1"]);
    expect(payload.rows[2].label_en).toBe("Network diagram");
  });

  // প্ল্যাটফর্মের সাব-ডোমেইন থেকে মার্কেটিং সাইটের /pricing লিংক মূল ডোমেইনে যায় কিনা যাচাই করি।
  it("Open pricing link: points from the platform sub-domain to the marketing domain", () => {
    expect(marketingPricingUrl({ protocol: "https:", hostname: "app.isptik.com", port: "" })).toBe("https://isptik.com/pricing");
    expect(marketingPricingUrl({ protocol: "http:", hostname: "isp.test", port: "3000" })).toBe("http://isp.test:3000/pricing");
  });

  // ঘরে চাপলে টিক বদলায়, বদলানো সারির সংখ্যা দেখায়, আর সেভে পুরো টেবিল ক্রমসহ পাঠানো হয় কিনা যাচাই করি।
  it("Editor: a cell press changes the tick, the bar counts it, and Save sends the whole table", async () => {
    const user = userEvent.setup();
    renderEditor();

    const save = screen.getByRole("button", { name: /pricing_rows\.save/ });
    expect(save).toBeDisabled();
    const hrRow = screen.getByRole("row", { name: /HR & payroll/ });
    await user.click(within(hrRow).getByRole("button", { name: /pricing_rows\.cell_off.*Basic/ }));

    expect(screen.getByText(/pricing_rows\.unsaved/)).toHaveTextContent('"count":1');
    await user.click(save);
    expect(mutate).toHaveBeenCalledWith({
      rows: [
        { id: "f1", label_en: "Client management", label_bn: "ক্লায়েন্ট ম্যানেজমেন্ট", group: "feature", is_visible: true, plan_ids: ["basic", "premium"] },
        { id: "f2", label_en: "HR & payroll", label_bn: "এইচআর ও পেরোল", group: "feature", is_visible: true, plan_ids: ["premium", "basic"] },
        { id: "a1", label_en: "OLT integration for ONU", label_bn: "ONU-এর জন্য OLT ইন্টিগ্রেশন", group: "addon", is_visible: true, plan_ids: ["basic", "premium"] },
      ],
    });
  });

  // সারি মুছলে তালিকা থেকে সরে যায় এবং বাতিল চাপলে সেভ করা টেবিল ফিরে আসে কিনা যাচাই করি।
  it("Editor: Delete removes the row from the draft and Discard brings it back", async () => {
    const user = userEvent.setup();
    renderEditor();

    const hrRow = screen.getByRole("row", { name: /HR & payroll/ });
    await user.click(within(hrRow).getByRole("button", { name: "pricing_rows.delete" }));
    expect(screen.queryByRole("row", { name: /HR & payroll/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /pricing_rows\.discard/ }));
    expect(screen.getByRole("row", { name: /HR & payroll/ })).toBeInTheDocument();
  });

  // সম্পাদনার পারমিশন না থাকলে টেবিল শুধু দেখা যায়: ঘর বন্ধ, সারি যোগ ও সেভ বার থাকে না কিনা যাচাই করি।
  it("Editor: read only without pricing-features.edit", () => {
    access.edit = false;
    renderEditor();

    const hrRow = screen.getByRole("row", { name: /HR & payroll/ });
    expect(within(hrRow).getByRole("button", { name: /Basic/ })).toBeDisabled();
    expect(screen.queryByRole("button", { name: /pricing_rows\.add_row/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /pricing_rows\.save/ })).not.toBeInTheDocument();
  });
});
