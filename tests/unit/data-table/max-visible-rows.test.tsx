import { render } from "@testing-library/react";
import type { ColumnDef } from "@tanstack/react-table";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DataTable } from "@/components/data-table/data-table";
import { TableLayoutProvider } from "@/context/table-layout-provider";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/max-visible-rows-test",
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/components/ui/sidebar", () => ({
  useSidebar: () => ({ isMobile: false }),
}));

vi.mock("@/components/change-pagination", () => ({
  default: () => <span data-testid="page-size" />,
}));

type Row = { name: string };

const columns: ColumnDef<Row>[] = [{ accessorKey: "name", header: "Name" }];

const HEADER_PX = 40;
const ROW_PX = 48;

const rowsOf = (count: number): Row[] => Array.from({ length: count }, (_, i) => ({ name: `Row ${i + 1}` }));

/** jsdom has no layout: give the header and each body row a fixed height. */
function fakeLayout() {
  return vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    if (this instanceof HTMLTableRowElement && this.parentElement instanceof HTMLTableSectionElement && this.parentElement.tagName === "TBODY") {
      const top = HEADER_PX + this.sectionRowIndex * ROW_PX;
      return { top, bottom: top + ROW_PX, height: ROW_PX, left: 0, right: 0, width: 0, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
    }
    return { top: 0, bottom: 0, height: 0, left: 0, right: 0, width: 0, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
  });
}

function renderTable(count: number, maxVisibleRows?: number) {
  return render(
    <TableLayoutProvider>
      <DataTable columns={columns} data={rowsOf(count)} toolbar={false} maxVisibleRows={maxVisibleRows} />
    </TableLayoutProvider>,
  );
}

const scrollBox = (container: HTMLElement) => container.querySelector<HTMLElement>("[data-table-scroll-container]");

describe("DataTable maxVisibleRows", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ডিটেইলস ভিউয়ের তালিকায় প্রথম পাঁচটি সারি দেখা যায়, বাকিগুলো টেবিলের ভেতরে স্ক্রল হয় কিনা যাচাই করি।
  it("Data table row limit: caps the height at the first five rows and scrolls the rest", () => {
    fakeLayout();
    const { container, getByText } = renderTable(8, 5);

    const box = scrollBox(container);
    expect(box?.style.maxHeight).toBe(`${HEADER_PX + 5 * ROW_PX}px`);
    expect(box).toHaveClass("overflow-auto");
    expect(container.querySelector("thead")).toHaveClass("sticky");
    // The other rows stay in the page; only the box limits what is seen.
    expect(getByText("Row 8")).toBeInTheDocument();
  });

  // সারির সংখ্যা সীমার মধ্যে থাকলে টেবিলের উচ্চতা সীমিত হয় না কিনা যাচাই করি।
  it("Data table row limit: leaves the height alone when there are five rows or fewer", () => {
    fakeLayout();
    const { container } = renderTable(5, 5);

    expect(scrollBox(container)?.style.maxHeight).toBe("");
  });

  // সীমা না দিলে আগের মতোই সব সারি দেখা যায় কিনা যাচাই করি।
  it("Data table row limit: leaves the height alone when no limit is given", () => {
    fakeLayout();
    const { container } = renderTable(8);

    expect(scrollBox(container)?.style.maxHeight).toBe("");
  });

  // লুকানো টেবিলের মাপ শূন্য হলে উচ্চতা শূন্যে আটকে যায় না কিনা যাচাই করি।
  it("Data table row limit: stays uncapped while the table has no size", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      top: 0, bottom: 0, height: 0, left: 0, right: 0, width: 0, x: 0, y: 0, toJSON: () => ({}),
    } as DOMRect);
    const { container } = renderTable(8, 5);

    expect(scrollBox(container)?.style.maxHeight).toBe("");
  });
});
