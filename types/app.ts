import type { ClientViewMode } from "@/components/clients/view-mode/client-view-mode";
import type { ReferralSeller } from "@/components/referrals/referral-type";
export interface Settings {
  auto_inactive_client_invoice_due?: number;
  auto_inactive_client_time?: number | string | null;
  auto_active_client_after_payment?: number | string | null;
  payment_deadline?: number | string | null;
  auto_inactive_client_termination_date?: number | string | null;
  gmap_api?: string;
  invoice_prefix?: string;
  lat?: number;
  lon?: number;
  sms_after_payment_received?: number;
  roles?: string[];
  show_dashboard_header?: boolean;
  show_table_header?: boolean;
  [key: string]: unknown;
}

export interface Staff {
  name?: string;
  id?: string;
  photo?: string | null;
  item_per_page?: number;
  address?: string;
  fund?: {
    id: number | string;
    uuid?: string | null;
    name?: string | null;
    balance?: number | string | null;
  } | null;
}

export interface Company {
  uuid: string;
  name: string;
  logo?: string;
  favicon?: string;
  domain?: string;
  platform?: boolean;
}

export interface ProfileReseller {
  uuid: string;
  name: string;
  logo?: string | null;
  avatar?: string | null;
  email?: string | null;
  company?: string | null;
  company_phone?: string | null;
  company_address?: string | null;
  status?: number;
}

export interface Profile {
  id: string;
  referral_seller_type?: ReferralSeller["seller_type"] | null;
  username?: string;
  phone?: number | string;
  name: string;
  email?: string;
  status: number;
  current_address?: string | null;
  avatar?: string | null;
  photo?: string | null;
  staff?: Staff | null;
  company?: Company | null;
  reseller?: ProfileReseller | null;
  /** The reseller's owner login: it may collect into any fund of its reseller. */
  reseller_owner?: boolean;
}

export type AppPermission = string;

export interface SubscriptionSummary {
  status: string;
  state: "active" | "trialing" | "grace" | "expired" | "none";
  plan_name: string;
  plan_id: string;
  ends_at: string | null;
  grace_days: number;
  grace_ends_at: string | null;
  days_remaining: number | null;
  due_amount: number;
  today: string;
  read_only_features: string[];
  disabled_features: string[];
  billing_period?: "month" | "year";
  slab?: { position: number; max_clients: number | null } | null;
  auto_next_slab?: boolean;
  /** The highest client-limit warning reached on this slab: 0, 80 or 95. */
  warned_percent?: number;
}

/** A client pinned in the client view search, with what the search list shows. */
export interface PinnedClient {
  id: string;
  name: string;
  sid?: string | null;
  phone?: string | null;
  pppoe_username?: string | null;
  current_address?: string | null;
  status?: number | string | null;
}

/** The signed-in user's own client view preferences (staff account settings). */
export interface ClientViewAccountSettings {
  /** "page": every list on one long page. "tabs": one list at a time. */
  list_layout: "page" | "tabs";
  /** "icons": a row of icon buttons. "labels": the main actions with a label, the rest in a menu. */
  button_style: "icons" | "labels";
  /** How "view client" links open for this user. Null: the company's (or reseller's) setting decides. */
  open_mode: ClientViewMode | null;
  pinned_clients: PinnedClient[];
}

/** Sent only for the demo tenant (and with its clients' bills): what a visitor should know. */
export interface DemoNotice {
  /** "03:00": when the data is rebuilt every night. */
  reset_at: string;
  timezone: string;
  sms: "test";
  /** bKash's public test wallet, when the demo pays through the bKash sandbox. */
  bkash_sandbox: { wallet: string; otp: string; pin: string } | null;
}

export interface AppData {
  settings: Settings;
  profile: Profile;
  permissions: AppPermission[];
  subscription?: SubscriptionSummary | null;
  demo?: DemoNotice | null;
  /** Sent with the first request, so the client view asks nothing more for them. */
  account_settings?: { client_view?: Partial<ClientViewAccountSettings> | null } | null;
}

// ─── Impersonation ──────────────────────────────────────────────────
export interface ImpersonationState {
  is_impersonating: boolean;
  chain: number[];
  original_user_id: number | null;
}

export interface ImpersonationUser {
  id: string;
  name: string;
  username?: string;
  email?: string;
  reseller_id?: string | null;
  roles?: { id: number; name: string }[];
  staff?: Staff | null;
  company?: {
    id: string;
    name: string;
    logo?: string;
    favicon?: string;
    domain?: string;
  };
}

export interface ImpersonationResponse {
  user: ImpersonationUser;
  token: string | null;
  impersonation: ImpersonationState;
}

export interface TenantListItem {
  id: string;
  name: string;
  user?: {
    uuid: string;
    name: string;
    username?: string;
  };
}
