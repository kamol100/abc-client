import { z } from "zod";

/**
 * The types the API accepts (SmsTemplate::TYPES in the backend).
 * "client_deactivated" is sent when staff switch a client off, "client_auto_deactivated" when
 * the system does it. "wallet_recharge" is the advance payment SMS.
 */
export const SMS_TEMPLATE_TYPES = [
  "welcome",
  "invoice_due",
  "invoice_due_reminder",
  "manual_invoice_client",
  "payment_received",
  "wallet_payment",
  "wallet_recharge",
  "client_activated",
  "client_deactivated",
  "client_auto_deactivated",
  "custom_client",
  "custom_other",
] as const;

export const SMS_TEMPLATE_TYPE_LABEL_KEYS: Record<
  SmsTemplateType,
  string
> = {
  welcome: "sms_template.template_type.options.welcome",
  invoice_due: "sms_template.template_type.options.invoice_due",
  manual_invoice_client: "sms_template.template_type.options.manual_invoice_client",
  payment_received: "sms_template.template_type.options.payment_received",
  wallet_payment: "sms_template.template_type.options.wallet_payment",
  wallet_recharge: "sms_template.template_type.options.wallet_recharge",
  client_activated: "sms_template.template_type.options.client_activated",
  client_deactivated: "sms_template.template_type.options.client_deactivated",
  client_auto_deactivated: "sms_template.template_type.options.client_auto_deactivated",
  invoice_due_reminder: "sms_template.template_type.options.invoice_due_reminder",
  custom_client: "sms_template.template_type.options.custom_client",
  custom_other: "sms_template.template_type.options.custom_other",
};

export type SmsTemplateType = (typeof SMS_TEMPLATE_TYPES)[number];

export const SmsTemplateTokenSchema = z.enum([
  "{{client_name}}",
  "{{client_id}}",
  "{{password}}",
  "{{package}}",
  "{{deadline}}",
  "{{total_due}}",
  "{{connection_count}}",
  "{{this_month}}",
  "{{day}}",
  "{{company_name}}",
  "{{company_phone}}",
  "{{invoice_type}}",
  "{{invoice_discount}}",
  "{{payment_link}}",
  "{{payment_amount}}",
  "{{payment_method}}",
  "{{payment_discount}}",
  "{{payment_id}}",
  "{{fund}}",
  "{{wallet_balance}}",
]);

export type SmsTemplateToken = z.infer<typeof SmsTemplateTokenSchema>;

/** Every variable the SMS builder can fill, for some template type. */
export const SMS_TEMPLATE_TOKENS = SmsTemplateTokenSchema.options;

/** Known from the client alone, so every client SMS can use them. */
const CLIENT_TOKENS: SmsTemplateToken[] = [
  "{{client_name}}",
  "{{client_id}}",
  "{{password}}",
  "{{package}}",
  "{{deadline}}",
  "{{total_due}}",
  "{{this_month}}",
];

const COMPANY_TOKENS: SmsTemplateToken[] = ["{{company_name}}", "{{company_phone}}"];

/**
 * The variables the SMS builder fills for each template type (BuildSms in the backend). A variable
 * that is not in a type's list is removed from the SMS before it is sent, so the form offers only
 * these. "custom_other" goes to a typed phone number: there is no client to take a value from.
 */
export const SMS_TEMPLATE_TOKENS_BY_TYPE: Record<SmsTemplateType, SmsTemplateToken[]> = {
  welcome: [...CLIENT_TOKENS, ...COMPANY_TOKENS],
  client_activated: [...CLIENT_TOKENS, ...COMPANY_TOKENS],
  client_deactivated: [...CLIENT_TOKENS, "{{payment_link}}", ...COMPANY_TOKENS],
  client_auto_deactivated: [...CLIENT_TOKENS, "{{payment_link}}", ...COMPANY_TOKENS],
  // {{connection_count}}: how many connections of the customer the SMS covers (more than 1
  // only for a combined SMS of linked connections).
  invoice_due: [...CLIENT_TOKENS, "{{connection_count}}", "{{invoice_discount}}", "{{payment_link}}", ...COMPANY_TOKENS],
  invoice_due_reminder: [...CLIENT_TOKENS, "{{connection_count}}", "{{day}}", "{{payment_link}}", ...COMPANY_TOKENS],
  manual_invoice_client: [
    ...CLIENT_TOKENS,
    "{{invoice_type}}",
    "{{invoice_discount}}",
    "{{payment_link}}",
    ...COMPANY_TOKENS,
  ],
  payment_received: [
    ...CLIENT_TOKENS,
    "{{connection_count}}",
    "{{payment_amount}}",
    "{{payment_method}}",
    "{{payment_discount}}",
    "{{payment_id}}",
    "{{fund}}",
    ...COMPANY_TOKENS,
  ],
  wallet_payment: [...CLIENT_TOKENS, "{{payment_amount}}", "{{payment_discount}}", ...COMPANY_TOKENS],
  wallet_recharge: [
    ...CLIENT_TOKENS,
    "{{payment_amount}}",
    "{{payment_method}}",
    "{{payment_id}}",
    "{{wallet_balance}}",
    "{{fund}}",
    ...COMPANY_TOKENS,
  ],
  custom_client: [...CLIENT_TOKENS, "{{payment_link}}", ...COMPANY_TOKENS],
  custom_other: [],
};

/** The variables to offer for a template type; none until a type is chosen. */
export function smsTemplateTokensFor(type: string | null | undefined): SmsTemplateToken[] {
  return type && type in SMS_TEMPLATE_TOKENS_BY_TYPE
    ? SMS_TEMPLATE_TOKENS_BY_TYPE[type as SmsTemplateType]
    : [];
}

export const SmsTemplateRowSchema = z.object({
  id: z.coerce.number(),
  name: z.string(),
  message: z.string().nullable().optional(),
  template_type: z.string(),
  deletable: z.coerce.number().nullable().optional(),
  created_at: z.string().nullable().optional(),
  updated_at: z.string().nullable().optional(),
}).passthrough();

export type SmsTemplateRow = z.infer<typeof SmsTemplateRowSchema>;

export const SmsTemplateFormSchema = z.object({
  name: z.string({
    required_error: "sms_template.name.errors.required",
    invalid_type_error: "sms_template.name.errors.invalid",
  }).min(2, { message: "sms_template.name.errors.min" }),
  message: z.string({
    required_error: "sms_template.message.errors.required",
    invalid_type_error: "sms_template.message.errors.invalid",
  }).min(1, { message: "sms_template.message.errors.required" }),
  template_type: z.enum(SMS_TEMPLATE_TYPES, {
    required_error: "sms_template.template_type.errors.required",
    invalid_type_error: "sms_template.template_type.errors.invalid",
  }),
});

export type SmsTemplateFormInput = z.input<typeof SmsTemplateFormSchema>;
export type SmsTemplatePayload = z.output<typeof SmsTemplateFormSchema>;
