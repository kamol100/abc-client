import type { DemoNotice } from "@/types/app";

export type ClientPackage = {
  name: string;
  bandwidth: string | null;
  mikrotik_profile: string | null;
  price: number | string | null;
};

export type InvoiceDueItem = {
  id: string;
  invoice_id: string;
  invoice_type: string | null;
  month: string;
  due_date: string | null;
  after_discount_amount: number | string;
  /** Part payments already taken against this invoice. */
  amount_paid?: number | string;
  /** What is still owed: after_discount_amount less amount_paid. */
  remaining?: number | string;
  discount: number | string;
  line_total_discount: number | string;
};

export type ClientPaymentData = {
  id: string;
  name: string;
  phone: string;
  status: "Active" | "Inactive";
  billing_terms: string | null;
  payment_terms: string | null;
  package: ClientPackage | null;
  invoice: InvoiceDueItem[];
  total_due: number | string;
  total_discount: number | string;
  /** The Client ID as people see it: tells one connection of a customer from another. */
  sid?: string | null;
  /**
   * How the pay page was opened: from a pay link, by typing a phone number, or by the
   * signed-in customer (the client portal).
   */
  opened_by?: "link" | "phone" | "account";
  /** The connection's address. Only behind a pay link, never for a typed phone number. */
  address?: string | null;
  /**
   * The customer's other connections that can be paid in the same payment: the linked
   * connections (pay link) or the ones on the same phone number (typed number).
   */
  connections?: ClientPaymentData[];
  /**
   * Whether the customer may untick bills before paying (the owner's setting, off by default).
   * Off: every listed bill is paid and the tick boxes are locked.
   */
  can_choose_bills?: boolean;
  /** Advance money the client holds. Only the client portal sends it. */
  wallet_balance?: number;
  /** Only for a client of the demo tenant. */
  demo?: DemoNotice | null;
};

export type ClientPaymentResponse = {
  data: ClientPaymentData;
};
