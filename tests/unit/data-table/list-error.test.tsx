import { render } from "@testing-library/react";
import type { ColumnDef } from "@tanstack/react-table";
import { describe, expect, it, vi } from "vitest";
import { DataTable } from "@/components/data-table/data-table";
import { listErrorMessage } from "@/components/data-table/list-error";
import { TableLayoutProvider } from "@/context/table-layout-provider";
import { ApiRequestError, isRefusal } from "@/lib/api/api-request-error";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/list-error-test",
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

function renderTable(data: Row[], error?: unknown) {
  return render(
    <TableLayoutProvider>
      <DataTable columns={columns} data={data} toolbar={false} error={error} />
    </TableLayoutProvider>,
  );
}

describe("DataTable list error", () => {
  // অনুমতি না থাকলে (403) তালিকা "No results" না দেখিয়ে অনুমতি নেই বার্তা দেখায় কিনা যাচাই করি।
  it("List refused: shows a no-permission message in place of No results", () => {
    const { getByText, queryByText } = renderTable([], new ApiRequestError("Insufficient permission!", 403));

    expect(getByText("data_table.no_permission")).toBeInTheDocument();
    expect(queryByText("data_table.no_results")).not.toBeInTheDocument();
  });

  // ত্রুটি না থাকলে খালি তালিকা আগের মতোই "No results" দেখায় কিনা যাচাই করি।
  it("Empty list without an error: still shows No results", () => {
    const { getByText } = renderTable([]);

    expect(getByText("data_table.no_results")).toBeInTheDocument();
  });

  // আগের সারি থাকলে ত্রুটি হলেও সারিগুলো থাকে, বার্তা সারির জায়গা নেয় না কিনা যাচাই করি।
  it("List failed with rows on screen: keeps the rows", () => {
    const { getByText, queryByText } = renderTable([{ name: "Row 1" }], new ApiRequestError("Server error", 500));

    expect(getByText("Row 1")).toBeInTheDocument();
    expect(queryByText("data_table.load_failed")).not.toBeInTheDocument();
  });

  // কোন ত্রুটিতে কোন বার্তা: API-র নিজের কী, প্ল্যানের কী, 403, বাকি সব — যাচাই করি।
  it("List error message: picks the API's key, the plan key, no permission, or could not load", () => {
    expect(listErrorMessage(null)).toBeNull();
    expect(listErrorMessage(new ApiRequestError("Company only", 403, undefined, "reseller.company_only", { a: 1 })))
      .toEqual({ key: "reseller.company_only", params: { a: 1 } });
    expect(listErrorMessage(new ApiRequestError("subscription.feature_not_in_plan", 403)))
      .toEqual({ key: "subscription.feature_not_in_plan" });
    expect(listErrorMessage(new ApiRequestError("Insufficient permission!", 403))).toEqual({ key: "data_table.no_permission" });
    expect(listErrorMessage(new ApiRequestError("Server error", 500))).toEqual({ key: "data_table.load_failed" });
    expect(listErrorMessage(new Error("network"))).toEqual({ key: "data_table.load_failed" });
  });

  // 403 আবার চেষ্টা করা হয় না, অন্য ত্রুটি হয় — যাচাই করি।
  it("Refusal check: only a 403 counts as a refusal", () => {
    expect(isRefusal(new ApiRequestError("Insufficient permission!", 403))).toBe(true);
    expect(isRefusal(new ApiRequestError("Server error", 500))).toBe(false);
    expect(isRefusal(new Error("network"))).toBe(false);
  });
});
