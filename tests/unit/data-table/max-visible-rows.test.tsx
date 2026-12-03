import { render } from "@testing-library/react";
import type { ColumnDef } from "@tanstack/react-table";
import { describe, expect, it, vi } from "vitest";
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

function renderTable(count: number, maxVisibleRows?: number) {
  return render(
    <TableLayoutProvider>
      <DataTable columns={columns} data={rowsOf(count)} toolbar={false} maxVisibleRows={maxVisibleRows} />
    </TableLayoutProvider>,
  );
}

const scrollBox = (container: HTMLElement) => container.querySelector<HTMLElement>("[data-table-scroll-container]");

describe("DataTable maxVisibleRows", () => {
  // ডিটেইলস ভিউয়ের তালিকার সারির বাক্স পাঁচ সারির সমান স্থির উচ্চতায় থাকে, হেডার আটকে থাকে এবং বাড়তি সারি ভেতরে স্ক্রল হয় কিনা যাচাই করি।
  it("Data table row limit: gives the rows box the height of five rows and scrolls the rest inside it", () => {
    const { container, getByText } = renderTable(8, 5);

    const box = scrollBox(container);
    expect(box?.style.height).toBe(`${HEADER_PX + 5 * ROW_PX}px`);
    expect(box).toHaveClass("overflow-auto");
    expect(container.querySelector("thead")).toHaveClass("sticky");
    // The other rows stay in the page; only the box limits what is seen.
    expect(getByText("Row 8")).toBeInTheDocument();
  });

  // সারি কম, শূন্য বা লোডিং — সব অবস্থায় বাক্সের উচ্চতা একই থাকে, যাতে নিচের অংশ না নড়ে কিনা যাচাই করি।
  it("Data table row limit: keeps the same height with few rows, no rows and while loading", () => {
    const expected = `${HEADER_PX + 5 * ROW_PX}px`;

    expect(scrollBox(renderTable(2, 5).container)?.style.height).toBe(expected);
    expect(scrollBox(renderTable(0, 5).container)?.style.height).toBe(expected);

    const loading = render(
      <TableLayoutProvider>
        <DataTable columns={columns} data={[]} toolbar={false} maxVisibleRows={5} isLoading />
      </TableLayoutProvider>,
    );
    expect(scrollBox(loading.container)?.style.height).toBe(expected);
    // Five skeleton rows, each as high as the room kept for one row.
    const skeletonRows = loading.container.querySelectorAll<HTMLElement>("tbody tr");
    expect(skeletonRows).toHaveLength(5);
    expect(skeletonRows[0].style.height).toBe(`${ROW_PX}px`);
  });

  // সীমা না দিলে আগের মতোই টেবিলের উচ্চতা সারি অনুযায়ী থাকে কিনা যাচাই করি।
  it("Data table row limit: leaves the height alone when no limit is given", () => {
    const { container } = renderTable(8);

    expect(scrollBox(container)?.style.height).toBe("");
  });
});
