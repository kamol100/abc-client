import { z } from "zod";
import { InvoiceDueItemSchema } from "@/components/clients/client-type";
import { isBdMobile, normalizeBdMobile } from "@/lib/phone";

const NullableNumberSchema = z.preprocess((value) => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : value;
}, z.number().nullable().optional());

const RefSchema = z
  .object({
    id: z.coerce.number(),
    name: z.string(),
  })
  .passthrough();

export const SmsTemplateSummarySchema = z
  .object({
    id: z.coerce.number(),
    name: z.string(),
    message: z.string().nullable().optional(),
    template_type: z.string().nullable().optional(),
  })
  .passthrough();

export type SmsTemplateSummary = z.infer<typeof SmsTemplateSummarySchema>;

export const SmsSendModeSchema = z.enum(["live", "test"]);

export type SmsSendMode = z.infer<typeof SmsSendModeSchema>;

export const SmsSentClientRowSchema = z
  .object({
    id: z.coerce.number().optional(),
    cid: z.coerce.number().optional(),
    client_id: z.string().nullable().optional(),
    pppoe_username: z.string().nullable().optional(),
    name: z.string(),
    phone: z.string().nullable().optional(),
    status: z.coerce.number().optional(),
    current_address: z.string().nullable().optional(),
    zone: RefSchema.nullable().optional(),
    network: RefSchema.nullable().optional(),
    package: RefSchema.nullable().optional(),
    billing_term: z.enum(["prepaid", "postpaid"]).nullable().optional(),
    payment_deadline: z.string().nullable().optional(),
    invoiceDue: z.array(InvoiceDueItemSchema).nullable().optional(),
    discount: z.string().nullable().optional(),
  })
  .passthrough();

export type SmsSentClientRow = z.infer<typeof SmsSentClientRowSchema>;

export const SmsSentFormSchema = z
  .object({
    phone: z.string().trim().optional().default(""),
    sms_template_id: NullableNumberSchema,
    client_ids: z.array(z.string()).nullable().optional(),
    sms_body: z
      .string({
        required_error: "sms_sent.sms_body.errors.required",
      })
      .trim()
      .min(1, { message: "sms_sent.sms_body.errors.required" }),
  })
  .superRefine((value, ctx) => {
    const hasTemplate = value.sms_template_id !== null && value.sms_template_id !== undefined;
    const phone = value.phone?.trim() ?? "";

    if (!hasTemplate && !phone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["phone"],
        message: "sms_sent.phone_number.errors.required",
      });
    }
  });

export type SmsSentFormInput = z.input<typeof SmsSentFormSchema>;
export type SmsSentFormValues = z.output<typeof SmsSentFormSchema>;

const SmsSentStatusFilterSchema = z.preprocess((value) => {
  if (value === null || value === undefined || value === "" || value === "all") return "all";
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : value;
}, z.union([z.literal("all"), z.literal(0), z.literal(1)]));

export const SmsSentClientFilterSchema = z.object({
  any: z.string().trim().optional().default(""),
  network_id: NullableNumberSchema,
  zone_id: NullableNumberSchema,
  status: SmsSentStatusFilterSchema.default("all"),
});

export type SmsSentClientFilterInput = z.input<typeof SmsSentClientFilterSchema>;
export type SmsSentClientFilterValues = z.output<typeof SmsSentClientFilterSchema>;

/**
 * A number typed on the send page, or several separated by commas: true when every one is a
 * Bangladeshi mobile number. The API applies the same rule.
 */
export function isSendablePhoneList(value: string | null | undefined): boolean {
  const numbers = (value ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part !== "");

  return numbers.length > 0 && numbers.every((part) => isBdMobile(normalizeBdMobile(part)));
}

const INVOICE_DUE_TEMPLATE_TYPES = ["invoice_due", "invoice_due_reminder"] as const;

export function isInvoiceDueSmsTemplate(templateType: string | null | undefined): boolean {
  return (
    templateType === INVOICE_DUE_TEMPLATE_TYPES[0] ||
    templateType === INVOICE_DUE_TEMPLATE_TYPES[1]
  );
}

export function isCustomOtherSmsTemplate(templateType: string | null | undefined): boolean {
  return templateType === "custom_other";
}

/** Selected templates send to the client list, except custom_other which sends to a phone number. */
export function usesClientListSmsTemplate(templateType: string | null | undefined): boolean {
  return Boolean(templateType) && !isCustomOtherSmsTemplate(templateType);
}

export const SmsSentPayloadSchema = z.object({
  phone: z.string().nullable().optional(),
  sms_body: z.string(),
  sms_template_id: z.coerce.number().nullable().optional(),
  message: z.string(),
  custom_message: z.string(),
  all_client: z.coerce.number().default(0),
  status: z.coerce.number().nullable().optional(),
  clientIds: z.array(z.union([z.string(), z.number()])).nullable().optional(),
  client_filter: z.record(z.union([z.string(), z.number()])).optional(),
  sms_count: z.coerce.number().optional(),
  mode: SmsSendModeSchema.default("live"),
  send_now: z.boolean().optional(),
});

export type SmsSentPayload = z.output<typeof SmsSentPayloadSchema>;

export const SmsSendQuoteSchema = z.object({
  recipients: z.number(),
  total_units: z.number(),
  total_cost: z.number(),
  balance: z.number().nullable(),
  remaining_balance: z.number().nullable(),
  sufficient: z.boolean(),
  scheduled_at: z.string().nullable(),
  timezone: z.string(),
  billing_mode: z.enum(["wallet", "provider"]).optional(),
  provider: z.string().nullable().optional(),
});

export type SmsSendQuote = z.infer<typeof SmsSendQuoteSchema>;

/** Test sends and private gateways are not limited by the ISP wallet. */
export function canConfirmSmsSend(quote: SmsSendQuote, mode: SmsSendMode): boolean {
  if (quote.recipients <= 0) return false;
  if (mode === "test" || quote.billing_mode === "provider") return true;
  return quote.sufficient;
}

export function smsQuoteUsesWallet(quote: SmsSendQuote): boolean {
  return quote.billing_mode !== "provider";
}

export function buildSmsSentClientParams(
  filters: SmsSentClientFilterValues,
  options?: { invoiceDueOnly?: boolean }
): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  const any = filters.any?.trim();

  if (any) params.any = any;
  if (filters.network_id) params.network_id = filters.network_id;
  if (filters.zone_id) params.zone_id = filters.zone_id;
  if (filters.status === 0 || filters.status === 1) params.status = filters.status;
  // "unpaid" lists every client who still owes money: invoices that are due or only partly paid.
  if (options?.invoiceDueOnly) params.invoice = "unpaid";

  return params;
}

type BuildPayloadOptions = {
  formValues: SmsSentFormValues;
  filterValues: SmsSentClientFilterValues;
  smsCount: number;
  selectedClientIds?: (string | number)[];
  templateType?: string | null;
  mode?: SmsSendMode;
};

export function buildSmsSentPayload({
  formValues,
  filterValues,
  smsCount,
  selectedClientIds,
  templateType = null,
  mode = "live",
}: BuildPayloadOptions): SmsSentPayload {
  const hasTemplate =
    formValues.sms_template_id !== null && formValues.sms_template_id !== undefined;
  const phoneOnly = !hasTemplate || templateType == null || isCustomOtherSmsTemplate(templateType);
  const phoneNumber = phoneOnly ? formValues.phone?.trim() || null : null;
  const smsBody = formValues.sms_body.trim();
  const clientFilter = buildSmsSentClientParams(filterValues);
  const clientIds = !phoneOnly && selectedClientIds && selectedClientIds.length > 0
    ? selectedClientIds
    : null;

  return {
    phone: phoneNumber,
    sms_body: smsBody,
    sms_template_id: formValues.sms_template_id ?? null,
    message: smsBody,
    custom_message: smsBody,
    all_client: !phoneOnly && !clientIds ? 1 : 0,
    status: filterValues.status === 0 || filterValues.status === 1 ? filterValues.status : null,
    clientIds,
    client_filter: !phoneOnly ? clientFilter : undefined,
    sms_count: smsCount,
    mode,
  };
}
