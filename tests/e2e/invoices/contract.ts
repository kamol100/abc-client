import { z } from "zod";

// Independent Laravel resource contract, shared only by tests. Resource id is a UUID.
const Money = z.coerce.number().finite();
const ClientSchema = z.object({ id: z.number(), uuid: z.string().uuid(), name: z.string() });
const BillToSchema = z.object({
  type: z.enum(["client", "reseller", "company"]), id: z.number(),
  uuid: z.string().uuid().nullable(), name: z.string().nullable(),
}).passthrough();

export const InvoiceSchema = z.object({
  id: z.string().uuid(), trackID: z.string().min(1), status: z.enum(["due", "paid", "partial", "partial_paid"]),
  create_date: z.string(), due_date: z.string(), total_amount: Money,
  after_discount_amount: Money, amount_paid: Money, discount: Money, line_total_discount: Money,
  note: z.string().nullable().optional(), amount_due: Money.optional(),
  client: ClientSchema.nullable(),
  bill_to_type: z.enum(["client", "reseller", "company"]).nullable().optional(),
  bill_to: BillToSchema.nullable().optional(),
  invoice_type: z.object({ id: z.number(), name: z.string() }),
  zone: z.object({ id: z.number(), name: z.string() }).nullable().optional(),
  create_by: z.object({ id: z.number(), name: z.string() }).nullable().optional(),
  lines: z.array(z.object({ description: z.string(), amount: Money, quantity: Money, discount: Money, total_amount: Money }).passthrough()).optional(),
}).passthrough();

export const InvoiceListSchema = z.object({ data: z.array(InvoiceSchema), pagination: z.object({ total: z.number(), current_page: z.number(), total_pages: z.number() }).passthrough() });
export type Invoice = z.infer<typeof InvoiceSchema>;
export type ClientInvoice = Invoice & { client: z.infer<typeof ClientSchema> };

export function isClientInvoice(invoice: Invoice): invoice is ClientInvoice {
  return invoice.client !== null && (invoice.bill_to_type == null || invoice.bill_to_type === "client");
}

export function invoicePayerName(invoice: Invoice): string {
  const name = isClientInvoice(invoice) ? invoice.client.name : invoice.bill_to?.name;
  if (!name?.trim()) throw new Error("Payer display checks require an invoice with a named billed party.");
  return name.trim();
}
