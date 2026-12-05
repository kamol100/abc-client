import { describe, expect, it } from "vitest";
import en from "@/public/lang/en.json";
import bn from "@/public/lang/bn.json";
import {
  SMS_TEMPLATE_TOKENS,
  SMS_TEMPLATE_TOKENS_BY_TYPE,
  SMS_TEMPLATE_TYPES,
  SMS_TEMPLATE_TYPE_LABEL_KEYS,
  SmsTemplateFormSchema,
  smsTemplateTokensFor,
} from "@/components/sms-templates/sms-template-type";

const optionLabels = (lang: typeof en) => lang.sms_template.template_type.options as Record<string, string>;

describe("sms template types", () => {
  // টেমপ্লেট টাইপের তালিকায় ম্যানুয়াল ইনভয়েস, অটো ডিএক্টিভেশন ও অগ্রিম পেমেন্ট আছে, আর ব্যাকএন্ডে নেই এমন টাইপ বাদ গেছে কি না যাচাই করি।
  it("SMS template types: include manual invoice, auto deactivation and advance payment, and drop the unsupported reseller type", () => {
    expect(SMS_TEMPLATE_TYPES).toContain("manual_invoice_client");
    expect(SMS_TEMPLATE_TYPES).toContain("client_deactivated");
    expect(SMS_TEMPLATE_TYPES).toContain("client_auto_deactivated");
    expect(SMS_TEMPLATE_TYPES).toContain("wallet_recharge");
    expect(SMS_TEMPLATE_TYPES).not.toContain("invoice_due_reseller");
  });

  // প্রতিটি টেমপ্লেট টাইপের ইংরেজি ও বাংলা লেবেল আছে কি না, এবং অগ্রিম পেমেন্ট ও ডিএক্টিভেশনের লেবেল ঠিক আছে কি না যাচাই করি।
  it("SMS template types: every type has an English and a Bengali label", () => {
    for (const type of SMS_TEMPLATE_TYPES) {
      expect(SMS_TEMPLATE_TYPE_LABEL_KEYS[type]).toBe(`sms_template.template_type.options.${type}`);
      expect(optionLabels(en)[type], `en label for ${type}`).toBeTruthy();
      expect(optionLabels(bn as typeof en)[type], `bn label for ${type}`).toBeTruthy();
    }

    expect(optionLabels(en).wallet_recharge).toBe("Advance Payment");
    expect(optionLabels(en).client_deactivated).toBe("Client Deactivated (Manual)");
    expect(optionLabels(en).client_auto_deactivated).toBe("Client Deactivated (Auto)");
  });

  // টেমপ্লেট ফর্মে শুধু সেই প্লেসহোল্ডার দেখানো হয় যেগুলো SMS-এ বসানো হয়, আর অটো ডিএক্টিভেশন টাইপ ফর্মে গ্রহণযোগ্য কি না যাচাই করি।
  it("SMS template form: offers only placeholders the SMS builder fills and accepts the auto deactivation type", () => {
    expect(SMS_TEMPLATE_TOKENS).not.toContain("{{reseller_name}}");
    expect(SMS_TEMPLATE_TOKENS).not.toContain("{{opening_balance}}");
    expect(SMS_TEMPLATE_TOKENS).not.toContain("{{closing_balance}}");
    expect(SMS_TEMPLATE_TOKENS).toContain("{{password}}");

    const parsed = SmsTemplateFormSchema.safeParse({
      name: "Auto off",
      message: "Dear {{client_name}}",
      template_type: "client_auto_deactivated",
    });
    expect(parsed.success).toBe(true);
  });

  // প্রতিটি টেমপ্লেট টাইপের জন্য শুধু সেই ভ্যারিয়েবল দেখানো হয় যা ওই SMS-এ পূরণ হয়: পেমেন্টের ভ্যারিয়েবল শুধু পেমেন্ট টাইপে, ইনভয়েসের ভ্যারিয়েবল শুধু ইনভয়েস টাইপে।
  it("SMS template variables: each template type offers only the variables its SMS can fill", () => {
    for (const type of SMS_TEMPLATE_TYPES) {
      const tokens = SMS_TEMPLATE_TOKENS_BY_TYPE[type];
      expect(new Set(tokens).size, `no duplicate for ${type}`).toBe(tokens.length);
      for (const token of tokens) expect(SMS_TEMPLATE_TOKENS).toContain(token);
    }

    expect(smsTemplateTokensFor("payment_received")).toEqual(
      expect.arrayContaining(["{{payment_amount}}", "{{payment_method}}", "{{payment_discount}}", "{{payment_id}}"]),
    );
    expect(smsTemplateTokensFor("wallet_recharge")).toEqual(
      expect.arrayContaining(["{{payment_method}}", "{{payment_id}}", "{{wallet_balance}}"]),
    );
    expect(smsTemplateTokensFor("welcome")).not.toContain("{{payment_amount}}");
    expect(smsTemplateTokensFor("welcome")).toContain("{{password}}");
    expect(smsTemplateTokensFor("client_activated")).toContain("{{total_due}}");
    expect(smsTemplateTokensFor("invoice_due_reminder")).toContain("{{day}}");
    expect(smsTemplateTokensFor("invoice_due")).not.toContain("{{day}}");
    expect(smsTemplateTokensFor("manual_invoice_client")).toContain("{{invoice_type}}");
    expect(smsTemplateTokensFor("custom_client")).not.toContain("{{payment_id}}");
  });

  // সংযোগ বন্ধের (ম্যানুয়াল ও অটো) টেমপ্লেটে পেমেন্ট লিংক ভ্যারিয়েবল দেখানো হয়, কারণ ব্যাকএন্ড এখন সেটি পূরণ করে, আর চালু হওয়ার টেমপ্লেটে দেখানো হয় না।
  it("SMS template variables: manual and auto deactivation offer the payment link, activation does not", () => {
    expect(smsTemplateTokensFor("client_deactivated")).toContain("{{payment_link}}");
    expect(smsTemplateTokensFor("client_auto_deactivated")).toContain("{{payment_link}}");
    expect(smsTemplateTokensFor("client_activated")).not.toContain("{{payment_link}}");
  });

  // টাইপ বাছাই না করলে বা ফোন নম্বরে পাঠানোর টাইপে কোনো ভ্যারিয়েবল দেখানো হয় না, এবং পুরোনো বানান {{payment_Id}} আর তালিকায় নেই কি না যাচাই করি।
  it("SMS template variables: none before a type is chosen or for Custom Other, and the old payment id spelling is not offered", () => {
    expect(smsTemplateTokensFor(undefined)).toEqual([]);
    expect(smsTemplateTokensFor("")).toEqual([]);
    expect(smsTemplateTokensFor("custom_other")).toEqual([]);
    expect(smsTemplateTokensFor("unknown_type")).toEqual([]);
    expect(SMS_TEMPLATE_TOKENS as readonly string[]).not.toContain("{{payment_Id}}");
  });
});
