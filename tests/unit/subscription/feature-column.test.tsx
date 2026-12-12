import { render, screen } from "@testing-library/react";
import type { CellContext, ColumnDef } from "@tanstack/react-table";
import { describe, expect, it, vi } from "vitest";
import { FeatureColumns } from "@/components/subscription/feature-column";
import type { FeatureRow } from "@/components/subscription/feature-type";

const allowed = vi.hoisted(() => ({ names: new Set<string>() }));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@/context/app-provider", () => ({
  usePermissions: () => ({
    hasPermission: (name: string) => allowed.names.has(name),
  }),
}));

vi.mock("@/components/subscription/feature-permission-editor", () => ({
  default: () => <button type="button">permissions</button>,
}));

vi.mock("@/components/subscription/feature-form", () => ({
  default: () => <button type="button">edit</button>,
}));

vi.mock("@/components/delete-modal", () => ({
  DeleteModal: () => <button type="button">delete</button>,
}));

const feature: FeatureRow = {
  id: "feature-1",
  key: "inventory",
  name: "Inventory",
  permissions_count: 3,
};

function renderActions() {
  const column = FeatureColumns.find((item) => item.id === "actions") as ColumnDef<FeatureRow> | undefined;

  if (!column?.cell || typeof column.cell !== "function") {
    throw new Error("Missing actions cell");
  }

  return render(<>{column.cell({ row: { original: feature } } as CellContext<FeatureRow, unknown>)}</>);
}

describe("FeatureColumns", () => {
  // সাবস্ক্রিপশন, প্ল্যান ও ফিচার যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «lists name, key, type, permission count, and actions»।
  it("Subscription feature columns: lists name, key, type, permission count, and actions", () => {
    const keys = FeatureColumns.map((column) => ("accessorKey" in column ? column.accessorKey : column.id));

    expect(keys).toEqual(["name", "key", "kind", "permissions_count", "actions"]);
  });

  // সাবস্ক্রিপশন, প্ল্যান ও ফিচার যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «hides feature actions without permission»।
  it("Subscription feature columns: hides feature actions without permission", () => {
    allowed.names = new Set();
    renderActions();

    expect(screen.queryByRole("button", { name: "subscription.feature.permissions" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "subscription.feature.edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "common.delete" })).not.toBeInTheDocument();
  });

  // সাবস্ক্রিপশন, প্ল্যান ও ফিচার যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows permission, edit, and delete actions when allowed»।
  it("Subscription feature columns: shows permission, edit, and delete actions when allowed", () => {
    allowed.names = new Set(["features.permissions", "features.edit", "features.delete"]);
    renderActions();

    expect(screen.getByRole("button", { name: "subscription.feature.permissions" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "subscription.feature.edit" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "common.delete" })).toBeInTheDocument();
  });
});
