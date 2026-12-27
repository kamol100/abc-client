import { apiWallClock } from "@/components/notices/notice-text";
import { z } from "zod";
import { normalizeDateOnlyInput } from "@/lib/helper/helper";
import type { NoticeSeverity } from "@/components/notices/notice-types";

/** Who writes: the platform (ISPTIK) or the signed-in user's own company or reseller. */
export type NoticeAuthorKind = "platform" | "company" | "reseller";

export interface NoticeAuthorConfig {
  kind: NoticeAuthorKind;
  /** API path and permission prefix (permission name = route name). */
  api: "platform-notices" | "notices";
  /** Where the screens live. */
  basePath: "/platform-notices" | "/my-notices";
  audiences: readonly string[];
}

export const PLATFORM_AUDIENCES = ["all_tenants", "all_resellers", "everyone", "tenants", "resellers", "resellers_of", "clients_of"] as const;
export const COMPANY_AUDIENCES = ["my_resellers", "chosen_resellers", "my_clients", "client_group"] as const;
/** No sub-resellers (decision 13): a reseller posts to its own clients only. */
export const RESELLER_AUDIENCES = ["my_clients", "client_group"] as const;

/** Audiences that reach clients (client portal and customer app), not staff. */
export const CLIENT_AUDIENCES = ["clients_of", "my_clients", "client_group"];
/** Audiences whose chosen targets are tenants. */
export const COMPANY_TARGET_AUDIENCES = ["tenants", "resellers_of", "clients_of"];
/** Audiences whose chosen targets are resellers. */
export const RESELLER_TARGET_AUDIENCES = ["resellers", "chosen_resellers"];

export const NOTICE_SEVERITIES: NoticeSeverity[] = ["info", "success", "warning", "critical"];
export const SUBSCRIPTION_STATES = ["active", "trialing", "grace", "expired"] as const;
export const STAFF_SCOPES = ["all", "admin", "permission"] as const;
export const POPUP_FREQUENCIES = ["once", "daily", "every_login"] as const;

export function noticeAuthorConfig(kind: NoticeAuthorKind): NoticeAuthorConfig {
  if (kind === "platform") {
    return { kind, api: "platform-notices", basePath: "/platform-notices", audiences: PLATFORM_AUDIENCES };
  }
  return { kind, api: "notices", basePath: "/my-notices", audiences: kind === "company" ? COMPANY_AUDIENCES : RESELLER_AUDIENCES };
}

export const isClientAudience = (audience: unknown): boolean => typeof audience === "string" && CLIENT_AUDIENCES.includes(audience);
export const isStaffAudience = (audience: unknown): boolean => typeof audience === "string" && audience !== "" && !CLIENT_AUDIENCES.includes(audience);

/** The options endpoint type for an audience's targets, or null when it has none. */
export function targetChoiceType(audience: unknown): "companies" | "resellers" | null {
  if (typeof audience !== "string") return null;
  if (COMPANY_TARGET_AUDIENCES.includes(audience)) return "companies";
  if (RESELLER_TARGET_AUDIENCES.includes(audience)) return "resellers";
  return null;
}

export type NoticeDisplayStatus = "draft" | "scheduled" | "active" | "ended";

interface NamedRef {
  id: string;
  name: string;
}

/** A notice as its author gets it (NoticeResource). */
export interface NoticeRow {
  id: string;
  key: string;
  author_type: NoticeAuthorKind;
  audience: string;
  targets: (NamedRef & { type: string })[];
  client_filter: { zone_ids?: NamedRef[]; package_ids?: NamedRef[]; network_ids?: NamedRef[] } | null;
  include_reseller_clients: boolean;
  staff_scope: string;
  staff_permission: string | null;
  subscription_states: string[];
  title_en: string;
  title_bn: string | null;
  body_en: string;
  body_bn: string | null;
  severity: NoticeSeverity;
  show_banner: boolean;
  show_board: boolean;
  show_popup: boolean;
  popup_frequency: string;
  dismissible: boolean;
  requires_ack: boolean;
  blocks_dashboard: boolean;
  pinned: boolean;
  scroll_long_text: boolean;
  cta_label_en: string | null;
  cta_label_bn: string | null;
  cta_url: string | null;
  /** Path of the picture on the API host; platform notices only. */
  image: string | null;
  push: boolean;
  sms: boolean;
  starts_at: string | null;
  ends_at: string | null;
  status: "draft" | "published";
  display_status: NoticeDisplayStatus;
  delivered_at: string | null;
  created_at: string | null;
  seen: number | null;
  acknowledged: number | null;
}

export interface NoticeStats {
  active: number;
  scheduled: number;
  not_acknowledged: number;
  rules_on?: number;
  rules_total?: number;
}

/** The SMS part of the reach count: priced like the Send SMS screen, only when SMS is ticked. */
export interface NoticeSmsQuote {
  recipients: number;
  total_units: number;
  total_cost: number;
  balance: number | null;
  sufficient: boolean;
  billing_mode: string;
  /** Why the account's gateway refuses sends now, or null. */
  blocked: string | null;
}

export interface NoticeReach {
  accounts: number;
  clients: number;
  sms?: NoticeSmsQuote | null;
}

const NO_HTML = /<\s*[a-z/!?]/i;
// As the API: an in-app path or https. A backslash is refused, since a browser reads "/\\host" as "//host".
const CTA_URL = /^(\/(?![/\\])[^\s<>"\\]*|https:\/\/[^\s<>"\\]+)$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** The picture's limits, as the API checks them (NoticeImages): JPG, PNG or WebP, up to 1,000 KB. */
export const NOTICE_IMAGE_MAX_BYTES = 1000 * 1024;
const NOTICE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Why a chosen file cannot be the notice's picture (a key under notice_authoring.image), or null. */
export function noticeImageFileError(file: Pick<File, "type" | "size">): "invalid_type" | "too_large" | null {
  if (!NOTICE_IMAGE_TYPES.includes(file.type)) return "invalid_type";
  if (file.size > NOTICE_IMAGE_MAX_BYTES) return "too_large";
  return null;
}

const plainText = (max: number, required?: string) =>
  z
    .string()
    .min(required ? 1 : 0, { message: required })
    .max(max, { message: "notice_authoring.errors.too_long" })
    .refine((value) => !NO_HTML.test(value), { message: "notice_authoring.errors.no_html" });

const optionalText = (max: number) => z.union([plainText(max), z.null(), z.undefined()]).transform((value) => value ?? "");
const flag = z.preprocess((value) => value === true || value === 1 || value === "1" || value === "true", z.boolean());
const uuidList = z.preprocess((value) => (Array.isArray(value) ? value.map(String) : []), z.array(z.string()));
const dateOnly = z.preprocess((value) => normalizeDateOnlyInput(value) ?? "", z.string());
const timeOfDay = z.preprocess((value) => (typeof value === "string" ? value : ""), z.string());

/** What the compose form validates. Server rules stay the source of truth (NoticeRequest). */
export const NoticeFormSchema = z
  .object({
    title_en: plainText(191, "notice_authoring.errors.title_required"),
    title_bn: optionalText(191),
    body_en: plainText(2000, "notice_authoring.errors.body_required"),
    body_bn: optionalText(2000),
    cta_label_en: optionalText(60),
    cta_label_bn: optionalText(60),
    cta_url: optionalText(500),
    image: optionalText(191),
    severity: z.enum(["info", "success", "warning", "critical"], { message: "notice_authoring.errors.severity_required" }),
    audience: z.string({ required_error: "notice_authoring.errors.audience_required" }).min(1, { message: "notice_authoring.errors.audience_required" }),
    target_ids: uuidList,
    zone_ids: uuidList,
    package_ids: uuidList,
    network_ids: uuidList,
    include_reseller_clients: flag,
    staff_scope: z.preprocess((value) => value || "all", z.enum(STAFF_SCOPES)),
    staff_permission: optionalText(191),
    subscription_states: uuidList,
    show_banner: flag,
    scroll_long_text: flag,
    show_board: flag,
    show_popup: flag,
    popup_frequency: z.preprocess((value) => value || "once", z.enum(POPUP_FREQUENCIES)),
    dismissible: flag,
    requires_ack: flag,
    blocks_dashboard: flag,
    pinned: flag,
    push: flag,
    sms: flag,
    starts_on: dateOnly,
    starts_time: timeOfDay,
    ends_on: dateOnly,
    ends_time: timeOfDay,
    publish: flag,
  })
  .superRefine((values, ctx) => {
    if (!values.show_banner && !values.show_board && !values.show_popup) {
      ctx.addIssue({ code: "custom", path: ["show_board"], message: "notice_authoring.errors.place_required" });
    }
    if (values.cta_url !== "" && !CTA_URL.test(values.cta_url)) {
      ctx.addIssue({ code: "custom", path: ["cta_url"], message: "notice_authoring.errors.cta_url" });
    }
    if (values.cta_url !== "" && values.cta_label_en.trim() === "") {
      ctx.addIssue({ code: "custom", path: ["cta_label_en"], message: "notice_authoring.errors.cta_label_required" });
    }
    if (targetChoiceType(values.audience) !== null && values.target_ids.length === 0) {
      ctx.addIssue({ code: "custom", path: ["target_ids"], message: "notice_authoring.errors.targets_required" });
    }
    if (values.staff_scope === "permission" && isStaffAudience(values.audience) && values.staff_permission.trim() === "") {
      ctx.addIssue({ code: "custom", path: ["staff_permission"], message: "notice_authoring.errors.permission_required" });
    }
    for (const key of ["starts_time", "ends_time"] as const) {
      if (values[key] !== "" && !TIME.test(values[key])) {
        ctx.addIssue({ code: "custom", path: [key], message: "notice_authoring.errors.time" });
      }
    }
    const start = combineDateTime(values.starts_on, values.starts_time, "00:00");
    const end = combineDateTime(values.ends_on, values.ends_time, "23:59");
    if (start && end && end <= start) {
      ctx.addIssue({ code: "custom", path: ["ends_on"], message: "notice_authoring.errors.end_after_start" });
    }
  });

export type NoticeFormValues = z.output<typeof NoticeFormSchema>;

/** "2026-12-12" + "09:00" → "2026-12-12 09:00:00" (the API's local time), or null without a day. */
export function combineDateTime(day: string, time: string, fallbackTime: string): string | null {
  if (!day) return null;
  return `${day} ${time || fallbackTime}:00`;
}

/** The request body for create, edit and the reach count. Only what this author and audience use. */
export function toNoticePayload(values: NoticeFormValues, author: NoticeAuthorKind): Record<string, unknown> {
  const clients = isClientAudience(values.audience);
  const staff = !clients;
  const payload: Record<string, unknown> = {
    title_en: values.title_en.trim(),
    title_bn: values.title_bn.trim() || null,
    body_en: values.body_en.trim(),
    body_bn: values.body_bn.trim() || null,
    severity: values.severity,
    audience: values.audience,
    target_ids: targetChoiceType(values.audience) ? values.target_ids : [],
    client_filter:
      values.audience === "client_group"
        ? { zone_ids: values.zone_ids, package_ids: values.package_ids, network_ids: values.network_ids }
        : null,
    staff_scope: staff ? values.staff_scope : "all",
    staff_permission: staff && values.staff_scope === "permission" ? values.staff_permission.trim() : null,
    show_banner: values.show_banner,
    scroll_long_text: values.show_banner && values.scroll_long_text,
    show_board: values.show_board,
    show_popup: values.show_popup,
    popup_frequency: values.show_popup ? values.popup_frequency : "once",
    dismissible: values.dismissible,
    requires_ack: staff && values.requires_ack,
    pinned: values.pinned,
    push: values.push,
    cta_url: values.cta_url.trim() || null,
    cta_label_en: values.cta_url.trim() ? values.cta_label_en.trim() : null,
    cta_label_bn: values.cta_url.trim() ? values.cta_label_bn.trim() || null : null,
    starts_at: combineDateTime(values.starts_on, values.starts_time, "00:00"),
    ends_at: combineDateTime(values.ends_on, values.ends_time, "23:59"),
    publish: values.publish,
  };
  // Fields the API refuses for this author are left out, not sent as false.
  if (author === "company") payload.include_reseller_clients = clients && values.include_reseller_clients;
  if (author === "platform") {
    payload.subscription_states = staff ? values.subscription_states : [];
    payload.blocks_dashboard = staff && values.blocks_dashboard;
    payload.image = values.image.trim() || null;
  } else {
    payload.sms = clients && values.sms;
  }

  return payload;
}

/** The day and time the API saved, as the form sends them back: the API's own time, not the browser's. */
function localParts(iso: string | null): { day: Date | null; time: string } {
  const clock = apiWallClock(iso);
  return clock ? { day: clock.day, time: clock.time } : { day: null, time: "" };
}

/** A new notice: board card, can be dismissed, published when saved. */
export const NEW_NOTICE_VALUES: Record<string, unknown> = {
  severity: "info",
  audience: "",
  target_ids: [],
  zone_ids: [],
  package_ids: [],
  network_ids: [],
  staff_scope: "all",
  subscription_states: [],
  show_banner: false,
  scroll_long_text: false,
  show_board: true,
  show_popup: false,
  popup_frequency: "once",
  dismissible: true,
  requires_ack: false,
  blocks_dashboard: false,
  pinned: false,
  push: false,
  sms: false,
  include_reseller_clients: false,
  publish: true,
};

/** The edit form's values from a saved notice. */
export function noticeFormValues(row: NoticeRow): Record<string, unknown> {
  const start = localParts(row.starts_at);
  const end = localParts(row.ends_at);

  return {
    id: row.id,
    title_en: row.title_en,
    title_bn: row.title_bn ?? "",
    body_en: row.body_en,
    body_bn: row.body_bn ?? "",
    cta_label_en: row.cta_label_en ?? "",
    cta_label_bn: row.cta_label_bn ?? "",
    cta_url: row.cta_url ?? "",
    image: row.image ?? "",
    severity: row.severity,
    audience: row.audience,
    target_ids: row.targets.map((target) => target.id),
    zone_ids: row.client_filter?.zone_ids?.map((zone) => zone.id) ?? [],
    package_ids: row.client_filter?.package_ids?.map((item) => item.id) ?? [],
    network_ids: row.client_filter?.network_ids?.map((item) => item.id) ?? [],
    include_reseller_clients: row.include_reseller_clients,
    staff_scope: row.staff_scope || "all",
    staff_permission: row.staff_permission ?? "",
    subscription_states: row.subscription_states ?? [],
    show_banner: row.show_banner,
    scroll_long_text: row.scroll_long_text,
    show_board: row.show_board,
    show_popup: row.show_popup,
    popup_frequency: row.popup_frequency || "once",
    dismissible: row.dismissible,
    requires_ack: row.requires_ack,
    blocks_dashboard: row.blocks_dashboard,
    pinned: row.pinned,
    push: row.push,
    sms: row.sms,
    starts_on: start.day,
    starts_time: start.time,
    ends_on: end.day,
    ends_time: end.time,
    // A published notice stays published; only a draft offers "publish when saved".
    publish: row.status === "published",
  };
}
