import type { Page } from "@playwright/test";
import { test, expect, requirePermissions, type Session } from "@/tests/e2e/clients/fixtures";
import { InvoiceSchema, InvoiceListSchema, isClientInvoice, type Invoice } from "@/tests/e2e/invoices/contract";

export type { Invoice } from "@/tests/e2e/invoices/contract";
export async function invoices(staff: Session, query = "") {
  requirePermissions(staff, "invoices.access");
  return InvoiceListSchema.parse(await staff.get(`invoices${query ? `?${query}` : ""}`));
}
export async function detail(staff: Session, id: string) {
  requirePermissions(staff, "invoices.show");
  return InvoiceSchema.parse(await staff.get(`invoices/${id}`));
}
export async function sample(staff: Session, status?: Invoice["status"], accepts: (invoice: Invoice) => boolean = () => true) {
  const list = await invoices(staff, status ? `status=${status}` : "");
  const candidate = list.data.filter(accepts).sort((a, b) => a.id.localeCompare(b.id))[0];
  if (!candidate) throw new Error(`Invoice checks require a visible ${status ?? "named"} invoice matching this scenario's required relations; provision local fixtures.`);
  return candidate;
}
export async function sampleClient(staff: Session, status?: Invoice["status"]) {
  const candidate = await sample(staff, status, isClientInvoice);
  if (!isClientInvoice(candidate)) throw new Error("Client-specific invoice checks require a client-billed invoice with a valid client relation.");
  return candidate;
}
export function row(page: Page, invoice: Invoice) {
  return page.getByRole("row").filter({ has: page.getByText(invoice.trackID, { exact: true }) });
}
export async function assertRows(page: Page, expected: Invoice[]) {
  if (!expected.length) {
    await expect(page.getByText("No results", { exact: true })).toBeVisible();
    return;
  }
  // Track ID is the mandatory, non-hideable identity column in both tables.
  await expect(page.locator("table tbody tr td:first-child")).toHaveText(expected.map(i => i.trackID));
}
export async function filters(page: Page) {
  const input = page.getByPlaceholder("Invoice ID", { exact: true });
  if (!await input.isVisible()) {
    // Shared desktop filter trigger lacks an accessible name; use rendered icon.
    await page.getByRole("button").filter({ has: page.locator("svg.lucide-funnel") }).click();
  }
  await expect(input).toBeVisible();
  return input;
}
export async function select(page: Page, field: string, label: string) {
  const input = page.locator(`#react-select-${field}-input`);
  if (field === "status") await input.click();
  else await input.fill(label);
  await page.getByRole("option", { name: label, exact: true }).click();
}
export async function createForm(page: Page, staff: Session) {
  requirePermissions(staff, "invoices.create");
  await page.goto("/invoices/create");
  // Bootstrap has async dropdowns/date defaults and no hydration-ready landmark.
  await page.waitForLoadState("networkidle");
  await expect(page.locator('[id="lines.0.description"]')).toBeVisible();
}
export { test, expect, requirePermissions };
