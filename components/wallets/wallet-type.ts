import { z } from "zod";

export const WalletClientRefSchema = z
  .object({
    uuid: z.string(),
    name: z.string(),
    pppoe_username: z.string().nullable().optional(),
    termination_date: z.string().nullable().optional(),
  })
  .passthrough();

/**
 * The two balances one wallet holds. "account" pays a company's subscription and a reseller's
 * client recharges; "sms" pays for SMS only and is always bought from the platform.
 */
export const WalletBalanceTypes = ["account", "sms"] as const;
export const WalletBalanceTypeSchema = z.enum(WalletBalanceTypes);
export type WalletBalanceType = z.infer<typeof WalletBalanceTypeSchema>;

/**
 * The balance type an account's own recharge dialog opens on: a company (tenant) starts on SMS
 * balance, a reseller on account balance. Either can still pick the other.
 */
export const defaultRechargeBalanceType = (isReseller: boolean): WalletBalanceType =>
  isReseller ? "account" : "sms";

export const WalletRefSchema = z
  .object({
    uuid: z.string(),
    balance: z.coerce.number().default(0),
    sms_balance: z.coerce.number().default(0),
  })
  .passthrough();

export const WalletResellerRefSchema = z
  .object({
    id: z.string(),
    name: z.string().nullable().optional(),
  })
  .passthrough();

/**
 * What the API deletes together with a transaction that belongs to a payment.
 * `invoice_deleted` is true only for an advance payment; any other bill stays and is due again.
 */
export const LinkedPaymentChainSchema = z
  .object({
    source: z.string().nullable().optional(),
    amount: z.coerce.number().default(0),
    payment: z.coerce.string().nullable().optional(),
    invoice: z.coerce.string().nullable().optional(),
    invoice_deleted: z.boolean().default(false),
    fund: z.string().nullable().optional(),
    /** Sequence ids (tns_id) of the fund transactions that go too, comma separated. */
    fund_transaction: z.string().nullable().optional(),
    /** A wallet transaction goes too. False for an ordinary bill payment, which has none. */
    wallet: z.boolean().nullable().optional(),
    /** Paid from a reseller's own wallet: the wallet charge stays and nothing is refunded. */
    wallet_kept: z.boolean().nullable().optional(),
    /** The signed-in user may not delete it (a reseller, for a payment from its own wallet): no delete action. */
    delete_locked: z.boolean().nullable().optional(),
  })
  .passthrough();

export const WalletTransactionRowSchema = z
  .object({
    id: z.string(),
    transaction_id: z.coerce.number(),
    amount: z.coerce.number().default(0),
    transaction_type: z.string(),
    /** Which of the wallet's two balances it moved. Rows from before the split are "account". */
    balance_type: WalletBalanceTypeSchema.catch("account").default("account"),
    recharge_method: z.string().nullable().optional(),
    currency: z.string().nullable().optional(),
    reference: z.string().nullable().optional(),
    note: z.string().nullable().optional(),
    created_at: z.string().nullable().optional(),
    linked: LinkedPaymentChainSchema.nullable().optional(),
    /** The client a reseller's wallet was charged for (a recharge by days). */
    client: WalletClientRefSchema.nullable().optional(),
    wallet: WalletRefSchema.nullable().optional(),
  })
  .passthrough();

export const WalletResourceRowSchema = z
  .object({
    id: z.string(),
    balance: z.coerce.number().default(0),
    sms_balance: z.coerce.number().default(0),
    client: WalletClientRefSchema.nullable().optional(),
    reseller: WalletResellerRefSchema.nullable().optional(),
    transactions: z.array(WalletTransactionRowSchema).nullable().optional(),
    created_at: z.string().nullable().optional(),
    note: z.string().nullable().optional(),
  })
  .passthrough();

export const ClientRefSchema = z
  .object({
    id: z.coerce.string(),
    name: z.string(),
    phone: z.string().nullable().optional(),
    pppoe_username: z.string().nullable().optional(),
  })
  .passthrough();

export const ClientWalletRowSchema = z
  .object({
    id: z.coerce.string().optional(),
    balance: z.coerce.number().default(0),
    note: z.string().nullable().optional(),
    created_at: z.string().nullable().optional(),
    termination_date: z.string().nullable().optional(),
    client: ClientRefSchema.extend({
      termination_date: z.string().nullable().optional(),
    }).passthrough().nullable().optional(),
  })
  .passthrough();

export const MyWalletBalanceSchema = z
  .object({
    id: z.coerce.string().optional(),
    /** Account balance. */
    balance: z.coerce.number().default(0),
    sms_balance: z.coerce.number().default(0),
    /** The gateway an online recharge of each balance goes through: "paystation" or "bkash". */
    online: z
      .object({
        account: z.string().nullable().optional(),
        sms: z.string().nullable().optional(),
      })
      .optional(),
  })
  .passthrough();

export const WalletRechargeFormSchema = z.object({
  // Which balance the money buys. The API pays the right account: see BkashWalletForm.
  balance_type: WalletBalanceTypeSchema.default("account"),
  balance: z.coerce
    .number({
      required_error: "wallet.amount.errors.required",
      invalid_type_error: "wallet.amount.errors.required",
    })
    .gt(0, { message: "wallet.amount.errors.min" }),
});

export const ClientWalletRechargeFormSchema = z
  .object({
    clientUuid: z.string({
      required_error: "wallet.client.errors.required",
      invalid_type_error: "wallet.client.errors.required",
    }),
    balance: z.coerce
      .number({
        required_error: "wallet.amount.errors.required",
        invalid_type_error: "wallet.amount.errors.required",
      })
      .gt(0, { message: "wallet.amount.errors.min" }),
    // The fund account that received the money. The API books the advance as a
    // paid invoice and a payment in this fund. Empty until a fund is chosen.
    fund_id: z.preprocess(
      (value) => (value === "" || value == null ? undefined : value),
      z.coerce
        .number({
          required_error: "wallet.fund.errors.required",
          invalid_type_error: "wallet.fund.errors.required",
        })
        .min(1, { message: "wallet.fund.errors.required" })
    ),
    confirmation_sms: z.coerce.number().int().min(0).max(1).default(0),
    // Ticked: the client's due bills are paid first, and only the rest goes to the wallet.
    clear_dues: z.boolean().default(true),
    note: z.string().nullable().optional(),
  })
  .refine(
    (data) => data.clientUuid != null && data.clientUuid.length > 0,
    { message: "wallet.client.errors.required", path: ["clientUuid"] }
  );

export type WalletClientRef = z.infer<typeof WalletClientRefSchema>;
export type WalletRef = z.infer<typeof WalletRefSchema>;
export type WalletResellerRef = z.infer<typeof WalletResellerRefSchema>;
export type WalletResourceRow = z.infer<typeof WalletResourceRowSchema>;
export type LinkedPaymentChain = z.infer<typeof LinkedPaymentChainSchema>;
export type WalletTransactionRow = z.infer<typeof WalletTransactionRowSchema>;

/** Per-type totals of the filtered transaction list (all pages), from `wallets/{id}/wallet-transactions`. */
export const WalletTransactionReportsSchema = z.object({
    deposit: z.coerce.number().default(0),
    refund: z.coerce.number().default(0),
    deduction: z.coerce.number().default(0),
    withdraw: z.coerce.number().default(0),
});

export type WalletTransactionReports = z.infer<typeof WalletTransactionReportsSchema>;
export type ClientWalletRow = z.infer<typeof ClientWalletRowSchema>;
export type MyWalletBalance = z.infer<typeof MyWalletBalanceSchema>;

export type WalletRechargeFormInput = z.input<typeof WalletRechargeFormSchema>;
export type WalletRechargePayload = z.output<typeof WalletRechargeFormSchema>;

export const ResellerClientRechargeFormSchema = z
  .object({
    clientUuid: z.string().min(1, { message: "wallet.client.errors.required" }),
    days: z.union([z.string(), z.number()]),
  })
  .superRefine((data, ctx) => {
    const raw = typeof data.days === "string" ? data.days.trim() : data.days;
    if (raw === "") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["days"],
        message: "wallet.days.errors.required",
      });
      return;
    }

    const parsed = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isFinite(parsed)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["days"],
        message: "wallet.days.errors.invalid",
      });
      return;
    }

    if (parsed <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["days"],
        message: "wallet.days.errors.min",
      });
    }
  });

export type ClientWalletRechargeFormInput = z.input<
  typeof ClientWalletRechargeFormSchema
>;
export type ClientWalletRechargePayload = z.output<
  typeof ClientWalletRechargeFormSchema
>;
export type ResellerClientRechargeFormInput = z.input<
  typeof ResellerClientRechargeFormSchema
>;
export type ResellerClientRechargePayload = {
  clientUuid: string;
  cost: number;
  days: number;
  note: string;
};
