import { describe, expect, it, vi } from "vitest";
import {
  NEW_NOTICE_VALUES,
  NoticeFormSchema,
  noticeAuthorConfig,
  noticeFormValues,
  noticeImageFileError,
  toNoticePayload,
  type NoticeFormValues,
  type NoticeRow,
} from "@/components/notice-authoring/notice-authoring-type";
import { reachPayload, smsQuoteText } from "@/components/notice-authoring/notice-reach-preview";
import { parseReminderDays } from "@/components/notice-authoring/notice-rules";
import { noticeLockChoice, noticeLockPayload, withNoticeLockChoice } from "@/components/subscription/subscription-notice-lock";

vi.mock("@/app/actions", () => ({ useFetch: vi.fn() }));
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const TENANT = "11111111-1111-4111-8111-111111111111";

/** A filled compose form, parsed the way FormBuilder parses it before transformPayload. */
function parsed(values: Record<string, unknown>): NoticeFormValues {
  return NoticeFormSchema.parse({
    ...NEW_NOTICE_VALUES,
    title_en: "Router upgrade",
    body_en: "Short outage at night.",
    audience: "my_clients",
    ...values,
  });
}

function issues(values: Record<string, unknown>): string[] {
  const result = NoticeFormSchema.safeParse({
    ...NEW_NOTICE_VALUES,
    title_en: "Router upgrade",
    body_en: "Short outage at night.",
    audience: "my_clients",
    ...values,
  });
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe("notice compose form", () => {
  // প্রতিটি লেখকের অডিয়েন্স তালিকা ঠিক আছে কিনা যাচাই করি: রিসেলার শুধু নিজের ক্লায়েন্টদের পাঠাতে পারে।
  it("Notice author: gives each author only the audiences it may write to", () => {
    expect(noticeAuthorConfig("platform")).toMatchObject({ api: "platform-notices", basePath: "/platform-notices" });
    expect(noticeAuthorConfig("company").audiences).toContain("chosen_resellers");
    expect(noticeAuthorConfig("reseller")).toMatchObject({ api: "notices", basePath: "/my-notices", audiences: ["my_clients", "client_group"] });
  });

  // শিরোনাম, বার্তা, দেখানোর জায়গা, বাছাই করা লক্ষ্য আর বাটনের লেখা না থাকলে ফর্ম আটকায় কিনা যাচাই করি।
  it("Notice form: refuses a notice without a title, a place, chosen targets or a button label", () => {
    expect(issues({})).toEqual([]);
    expect(issues({ title_en: "" })).toContain("notice_authoring.errors.title_required");
    expect(issues({ show_board: false })).toContain("notice_authoring.errors.place_required");
    expect(issues({ audience: "tenants" })).toContain("notice_authoring.errors.targets_required");
    expect(issues({ cta_url: "/subscription" })).toContain("notice_authoring.errors.cta_label_required");
    expect(issues({ cta_url: "http://example.com", cta_label_en: "Open" })).toContain("notice_authoring.errors.cta_url");
    // A browser reads "/\\host" as "//host": not an in-app path.
    expect(issues({ cta_url: "/\\evil.example/x", cta_label_en: "Open" })).toContain("notice_authoring.errors.cta_url");
    expect(issues({ body_en: "<b>Hi</b>" })).toContain("notice_authoring.errors.no_html");
  });

  // শেষের সময় শুরুর আগে বা সমান হলে, আর ভুল সময়ের ফরম্যাটে ফর্ম আটকায় কিনা যাচাই করি।
  it("Notice form: refuses an end before the start and a badly written time", () => {
    expect(issues({ starts_on: "2026-12-20", ends_on: "2026-12-19" })).toContain("notice_authoring.errors.end_after_start");
    expect(issues({ starts_on: "2026-12-20", starts_time: "10:00", ends_on: "2026-12-20", ends_time: "09:00" })).toContain(
      "notice_authoring.errors.end_after_start",
    );
    expect(issues({ starts_time: "25:00" })).toContain("notice_authoring.errors.time");
    expect(issues({ staff_scope: "permission", audience: "my_resellers" })).toContain("notice_authoring.errors.permission_required");
  });

  // কোম্পানি ক্লায়েন্ট নোটিশে শুধু তার নিজের অনুমোদিত ফিল্ড পাঠায়, প্ল্যাটফর্মের ফিল্ড নয়, কিনা যাচাই করি।
  it("Notice payload: sends a company client notice with SMS and reseller clients, without platform fields", () => {
    const payload = toNoticePayload(
      parsed({
        audience: "client_group",
        zone_ids: ["z1"],
        include_reseller_clients: true,
        sms: true,
        requires_ack: true,
        staff_scope: "admin",
        starts_on: "2026-12-20",
        starts_time: "09:30",
        ends_on: "2026-12-21",
      }),
      "company",
    );

    expect(payload).toMatchObject({
      audience: "client_group",
      target_ids: [],
      client_filter: { zone_ids: ["z1"], package_ids: [], network_ids: [] },
      include_reseller_clients: true,
      sms: true,
      // Clients never acknowledge, and staff scope means nothing to them.
      requires_ack: false,
      staff_scope: "all",
      starts_at: "2026-12-20 09:30:00",
      ends_at: "2026-12-21 23:59:00",
    });
    expect(payload).not.toHaveProperty("blocks_dashboard");
    expect(payload).not.toHaveProperty("subscription_states");
  });

  // প্ল্যাটফর্ম স্টাফ নোটিশে লক আর সাবস্ক্রিপশন অবস্থা যায়, কিন্তু এসএমএস বা রিসেলার-ক্লায়েন্ট ফিল্ড যায় না কিনা যাচাই করি।
  it("Notice payload: sends a platform staff notice with the lock and states, without SMS", () => {
    const payload = toNoticePayload(
      parsed({
        audience: "tenants",
        target_ids: [TENANT],
        subscription_states: ["grace"],
        blocks_dashboard: true,
        sms: true,
        staff_scope: "permission",
        staff_permission: " invoices.access ",
        cta_url: "/subscription",
        cta_label_en: "Pay",
        show_popup: true,
        popup_frequency: "daily",
      }),
      "platform",
    );

    expect(payload).toMatchObject({
      target_ids: [TENANT],
      client_filter: null,
      subscription_states: ["grace"],
      blocks_dashboard: true,
      staff_scope: "permission",
      staff_permission: "invoices.access",
      cta_url: "/subscription",
      cta_label_en: "Pay",
      cta_label_bn: null,
      popup_frequency: "daily",
      starts_at: null,
      ends_at: null,
    });
    expect(payload).not.toHaveProperty("sms");
    expect(payload).not.toHaveProperty("include_reseller_clients");
  });

  // সংরক্ষিত নোটিশ সম্পাদনা ফর্মে খুললে তারিখ আর সময় আলাদা হয় এবং বাছাই করা আইডিগুলো আসে কিনা যাচাই করি।
  it("Notice edit: splits saved dates into day and time and keeps the chosen ids", () => {
    const row = {
      id: "n1",
      title_en: "Hi",
      title_bn: null,
      body_en: "Body",
      body_bn: null,
      severity: "info",
      audience: "client_group",
      targets: [],
      client_filter: { zone_ids: [{ id: "z1", name: "North" }] },
      staff_scope: null,
      starts_at: "2026-12-20T09:30:00",
      ends_at: null,
    } as unknown as NoticeRow;

    const values = noticeFormValues(row);

    expect(values.starts_time).toBe("09:30");
    expect(values.starts_on).toEqual(new Date(2026, 11, 20));
    expect(values.ends_on).toBeNull();
    expect(values.zone_ids).toEqual(["z1"]);
    expect(values.staff_scope).toBe("all");
    expect(values.title_bn).toBe("");
  });

  // ছবি ঐচ্ছিক: প্ল্যাটফর্ম নোটিশে ছবির পথ যায় বা null যায়, কোম্পানির নোটিশে ছবির ফিল্ড একদমই যায় না, আর সম্পাদনায় সংরক্ষিত ছবি ফেরে কিনা যাচাই করি।
  it("Notice image: is optional, goes only with a platform notice and comes back on edit", () => {
    const image = "/uploads/files/notice/11111111-1111-4111-8111-111111111111.png";
    const platform = { audience: "all_tenants" };

    expect(issues({})).toEqual([]);
    expect(toNoticePayload(parsed({ ...platform, image }), "platform").image).toBe(image);
    expect(toNoticePayload(parsed(platform), "platform").image).toBeNull();
    expect(toNoticePayload(parsed({ ...platform, image: "" }), "platform").image).toBeNull();
    expect(toNoticePayload(parsed({ image }), "company")).not.toHaveProperty("image");
    expect(noticeFormValues({ targets: [], image } as unknown as NoticeRow).image).toBe(image);
    expect(noticeFormValues({ targets: [], image: null } as unknown as NoticeRow).image).toBe("");
  });

  // ছবির ফাইল JPG, PNG বা WebP এবং ১০০০ KB-এর মধ্যে না হলে আপলোডের আগেই আটকায় কিনা যাচাই করি।
  it("Notice image: accepts JPG, PNG and WebP up to 1,000 KB and refuses other files", () => {
    expect(noticeImageFileError({ type: "image/png", size: 1000 * 1024 })).toBeNull();
    expect(noticeImageFileError({ type: "image/webp", size: 10 })).toBeNull();
    expect(noticeImageFileError({ type: "image/jpeg", size: 1000 * 1024 + 1 })).toBe("too_large");
    expect(noticeImageFileError({ type: "application/pdf", size: 10 })).toBe("invalid_type");
    expect(noticeImageFileError({ type: "image/svg+xml", size: 10 })).toBe("invalid_type");
  });
});

describe("notice reach and rules", () => {
  // অডিয়েন্স বা দরকারি লক্ষ্য বাছাই না করা পর্যন্ত রিচ গোনা হয় না, আর লেখকের ফিল্ডই শুধু যায় কিনা যাচাই করি।
  it("Notice reach: counts nothing until the audience and its targets are chosen", () => {
    const platform = noticeAuthorConfig("platform");
    const company = noticeAuthorConfig("company");

    expect(reachPayload({ audience: "" }, platform)).toBeNull();
    expect(reachPayload({ audience: "tenants", target_ids: [] }, platform)).toBeNull();
    expect(reachPayload({ audience: "tenants", target_ids: [TENANT], subscription_states: ["expired"] }, platform)).toEqual({
      audience: "tenants",
      target_ids: [TENANT],
      client_filter: null,
      staff_scope: "all",
      subscription_states: ["expired"],
    });
    expect(reachPayload({ audience: "my_clients", include_reseller_clients: true }, company)).toMatchObject({
      include_reseller_clients: true,
      client_filter: null,
    });
  });

  // এসএমএস টিক দিলে রিচ অনুরোধে লেখা যায় আর খরচের লাইন দেখায়, প্ল্যাটফর্ম বা স্টাফ নোটিশে যায় না কিনা যাচাই করি।
  it("Notice reach: asks the SMS cost only for a ticked client SMS and writes it on the line", () => {
    const company = noticeAuthorConfig("company");
    const t = ((key: string, values?: Record<string, unknown>) => (values ? `${key}|${JSON.stringify(values)}` : key)) as never;

    expect(reachPayload({ audience: "my_clients", sms: true, title_en: " Outage ", body_en: "Back at 6" }, company)).toMatchObject({
      sms: true,
      title_en: "Outage",
      body_en: "Back at 6",
    });
    expect(reachPayload({ audience: "my_clients", sms: false, title_en: "Outage" }, company)).not.toHaveProperty("sms");
    expect(reachPayload({ audience: "my_resellers", sms: true }, company)).not.toHaveProperty("sms");
    expect(reachPayload({ audience: "clients_of", target_ids: [TENANT], sms: true }, noticeAuthorConfig("platform"))).not.toHaveProperty("sms");

    const quote = { recipients: 98, total_units: 98, total_cost: 1960, balance: 50, sufficient: false, billing_mode: "wallet", blocked: null };
    expect(smsQuoteText(null, t)).toBeNull();
    expect(smsQuoteText(quote, t)).toBe('notice_authoring.reach.sms|{"count":98,"cost":"1,960"} notice_authoring.reach.sms_low_balance');
    expect(smsQuoteText({ ...quote, blocked: "sms_gateway_unconfigured" }, t)).toBe("notice_authoring.reach.sms_blocked");
  });

  // রিমাইন্ডারের দিন কমা দিয়ে লেখা গেলে বড় থেকে ছোট সাজায়, আর ভুল দিন হলে বাতিল করে কিনা যাচাই করি।
  it("Renewal reminder: reads days from 1 to 60, biggest first, and refuses anything else", () => {
    expect(parseReminderDays("1, 7,3 3")).toEqual([7, 3, 1]);
    expect(parseReminderDays("")).toBeNull();
    expect(parseReminderDays("0, 3")).toBeNull();
    expect(parseReminderDays("61")).toBeNull();
    expect(parseReminderDays("2.5")).toBeNull();
    expect(parseReminderDays("abc")).toBeNull();
  });

  // একটি অ্যাকাউন্টের লক সেটিং ফর্মের পছন্দে রূপ নেয় আর পাঠানোর সময় null, true বা false হয় কিনা যাচাই করি।
  it("Subscription lock: maps the account lock setting to a choice and back", () => {
    expect(noticeLockChoice(null)).toBe("default");
    expect(noticeLockChoice(true)).toBe("lock");
    expect(noticeLockChoice(false)).toBe("open");
    expect(withNoticeLockChoice({ id: "s1", notice_lock_on_expiry: false })).toMatchObject({ notice_lock: "open" });
    expect(noticeLockPayload({ status: "active", notice_lock: "default" })).toEqual({ status: "active", notice_lock_on_expiry: null });
    expect(noticeLockPayload({ notice_lock: "lock" })).toEqual({ notice_lock_on_expiry: true });
    expect(noticeLockPayload({ notice_lock: "open" })).toEqual({ notice_lock_on_expiry: false });
    // Create has no lock field: nothing is sent.
    expect(noticeLockPayload({ status: "active" })).toEqual({ status: "active" });
  });
});
