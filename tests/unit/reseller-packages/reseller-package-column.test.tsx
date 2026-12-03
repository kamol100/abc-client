import { render, renderHook, screen } from "@testing-library/react";
import { ReactNode } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useResellerPackageColumns } from "@/components/reseller-packages/reseller-package-column";
import { ResellerPackageRow } from "@/components/reseller-packages/reseller-package-type";

const { profileState } = vi.hoisted(() => ({
  profileState: {
    reseller: null as { uuid: string; name: string } | null,
  },
}));

vi.mock("@/context/app-provider", () => ({
  useProfile: () => ({ profile: profileState }),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@/components/reseller-packages/reseller-package-row-actions", () => ({
  default: () => null,
}));

vi.mock("@/lib/helper/helper", () => ({
  formatMoney: (value: unknown) => `money:${String(value)}`,
}));

const accessorKeys = (columns: ColumnDef<ResellerPackageRow>[]) =>
  columns.flatMap((column) =>
    "accessorKey" in column && column.accessorKey
      ? [String(column.accessorKey)]
      : []
  );

const renderCell = (column: ColumnDef<ResellerPackageRow> | undefined, original: Partial<ResellerPackageRow>) => {
  const cell = column?.cell as (context: { row: { original: Partial<ResellerPackageRow> } }) => ReactNode;
  render(<>{cell({ row: { original } })}</>);
};

describe("useResellerPackageColumns", () => {
  beforeEach(() => {
    profileState.reseller = null;
  });

  // কোম্পানি ইউজারের রিসেলার প্যাকেজ তালিকায় Price কলামে রিসেলারের কেনা দাম (buying_price) দেখায় এবং আলাদা Cost কলাম থাকে না কি না যাচাই করি।
  it("Reseller package column - Price: shows the buying price to company staff without a separate Cost column", () => {
    const { result } = renderHook(() => useResellerPackageColumns());
    const priceColumn = result.current.find(
      (column) => "accessorKey" in column && column.accessorKey === "price"
    );

    renderCell(priceColumn, { price: 900, buying_price: 500 });

    expect(screen.getByText("money:500")).toBeTruthy();
    expect(accessorKeys(result.current)).not.toContain("buying_price");
  });

  // রিসেলার ইউজার লগইন করলে রিসেলার প্যাকেজ তালিকায় Cost (buying_price) কলাম যোগ হয় কি না যাচাই করি।
  it("Reseller package column: adds the Cost column when the signed-in user is a reseller", () => {
    profileState.reseller = { uuid: "reseller-1", name: "North Reseller" };

    const { result } = renderHook(() => useResellerPackageColumns());

    expect(accessorKeys(result.current)).toContain("buying_price");
  });
});
