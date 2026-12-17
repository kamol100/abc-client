import { render, screen } from "@testing-library/react";
import { flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import type { AnchorHTMLAttributes } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardStaffCollectionColumns } from "@/components/dashboard/dashboard-staff-collection-columns";
import DashboardStaffCollectionFilterSchema from "@/components/dashboard/dashboard-staff-collection-filter-schema";
import type { DashboardInvoiceDetail, DashboardStaffCollectionDetail } from "@/components/dashboard/dashboard-type";

const permissions = vi.hoisted(() => ({ list: ["clients.show"] as string[] }));

vi.mock("@/context/app-provider", () => ({
  usePermissions: () => ({ hasPermission: (name: string) => permissions.list.includes(name) }),
}));

vi.mock("@/components/clients/view-mode/client-view-link", () => ({
  default: ({ clientId, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { clientId: string }) => (
    <a href={`/clients/${clientId}`} {...props} />
  ),
}));

const row: DashboardStaffCollectionDetail = {
  id: "pay-1",
  amount: 500,
  client: { id: 7, uuid: "client-uuid", name: "Rahim Uddin", pppoe_username: "rahim@isp" },
};

const clientColumn = DashboardStaffCollectionColumns.filter((column) => column.id === "client");

function ClientCell({ data }: { data: DashboardStaffCollectionDetail }) {
  const table = useReactTable({ data: [data], columns: clientColumn, getCoreRowModel: getCoreRowModel() });
  const cell = table.getRowModel().rows[0].getVisibleCells()[0];
  return <div>{flexRender(cell.column.columnDef.cell, cell.getContext())}</div>;
}

describe("Staff collection list", () => {
  beforeEach(() => {
    permissions.list = ["clients.show"];
  });

  // স্টাফ কালেকশন তালিকার ক্লায়েন্ট কলাম যাচাই করি: নামের নিচে PPPoE ইউজারনেম থাকবে এবং দুটোই ক্লায়েন্ট ভিউ-এর লিংক হবে।
  it("Staff collection client column: shows the PPPoE username under the name and links both to the client view", () => {
    render(<ClientCell data={row} />);

    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/clients/client-uuid");
    expect(link).toHaveTextContent("Rahim Uddin");
    expect(link).toHaveTextContent("rahim@isp");
  });

  // ক্লায়েন্ট দেখার অনুমতি না থাকলে যাচাই করি: নাম ও ইউজারনেম দেখাবে, কিন্তু লিংক হবে না।
  it("Staff collection client column: shows plain text when the user may not view clients", () => {
    permissions.list = [];
    render(<ClientCell data={row} />);

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText("Rahim Uddin")).toBeInTheDocument();
    expect(screen.getByText("rahim@isp")).toBeInTheDocument();
  });

  // ক্লায়েন্ট না থাকলে যাচাই করি: কলাম ভাঙবে না, একটি ড্যাশ দেখাবে।
  it("Staff collection client column: shows a dash when the payment has no client", () => {
    render(<ClientCell data={{ ...row, client: null }} />);

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  // ফিল্টার তালিকা যাচাই করি: due date-এর ঠিক পরে ফান্ড ড্রপডাউন থাকবে, যা অনুমতি অনুযায়ী ফান্ড আনে (ইনভয়েস পেমেন্টের মতো)।
  it("Staff collection filters: has the fund dropdown right after the due date, listing the funds the user's permissions allow", () => {
    const fields = DashboardStaffCollectionFilterSchema();
    const names = fields.map((field) => field.name);
    const fund = fields.find((field) => field.name === "fund_id");

    expect(names.indexOf("fund_id")).toBe(names.indexOf("due_date") + 1);
    expect(fund).toMatchObject({ type: "dropdown", api: "/dropdown-funds?scope=invoice-payment" });
  });
});

describe("Dashboard invoice paid columns", () => {
  // ইনভয়েস পরিশোধের তালিকায় স্টাফ কালেকশনের কলামগুলো থাকে, আর টাকার আগে "সংগ্রহকারী" কলাম যোগ হয়।
  it("Dashboard invoice paid columns: keep the staff collection columns and add who collected before the amount", async () => {
    const { DashboardInvoicePaidDetailColumns } = await import("@/components/dashboard/dashboard-card-details-columns");
    const ids = DashboardInvoicePaidDetailColumns.map((column) => column.id ?? ("accessorKey" in column ? column.accessorKey : ""));

    expect(ids.slice(-2)).toEqual(["collected_by", "amount"]);
    expect(ids).toContain("invoice_id");
  });
});

describe("Dashboard invoice due columns", () => {
  // বাকি ইনভয়েসের তালিকায় বিলের পুরো অঙ্কের পরে "বাকি" কলাম থাকে, আংশিক পরিশোধিত বিলে শুধু বাকি অংশ দেখায়।
  it("Dashboard invoice due columns - part paid bill: shows what is left in a Due column after the amount", async () => {
    const { DashboardInvoiceDueDetailColumns } = await import("@/components/dashboard/dashboard-card-details-columns");
    const ids = DashboardInvoiceDueDetailColumns.map((column) => column.id ?? ("accessorKey" in column ? column.accessorKey : ""));
    expect(ids.slice(-2)).toEqual(["amount", "due"]);

    const dueColumn = DashboardInvoiceDueDetailColumns.filter((column) => "accessorKey" in column && column.accessorKey === "due");
    const data: DashboardInvoiceDetail = { id: "inv-1", trackID: "INV-1", status: "partial", amount: 300, amount_paid: 120, due: 180 };
    function DueCell() {
      const table = useReactTable({ data: [data], columns: dueColumn, getCoreRowModel: getCoreRowModel() });
      const cell = table.getRowModel().rows[0].getVisibleCells()[0];
      return <div data-testid="due">{flexRender(cell.column.columnDef.cell, cell.getContext())}</div>;
    }
    render(<DueCell />);

    expect(screen.getByTestId("due").textContent).toContain("180");
    expect(screen.getByTestId("due").textContent).not.toContain("300");
  });
});
