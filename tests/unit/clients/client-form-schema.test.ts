import { describe, expect, it } from "vitest";
import { ClientFormFieldSchema } from "@/components/clients/client-form-schema";
import { applyFormFieldDefaults } from "@/components/form-wrapper/form-field-defaults";

describe("ClientFormFieldSchema", () => {
  // টার্মিনেশন তারিখ পরিবর্তনের অনুমতি না থাকলে ফিল্ডটি লুকানো থাকে, অনুমতি থাকলে দেখানো হয় কিনা যাচাই করি।
  it("Client form schema: hides the termination date without the termination date permission", () => {
    const terminationOf = (canEditTerminationDate?: boolean) =>
      ClientFormFieldSchema({ mode: "edit", canEditTerminationDate })
        .flatMap((section) => section.form)
        .find((field) => field.name === "termination_date");

    expect(terminationOf(true)?.permission).toBe(true);
    expect(terminationOf(false)?.permission).toBe(false);
    expect(terminationOf(undefined)?.permission).toBe(false);
  });

  // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows the next sid on the create pppoe label»।
  it("Client form schema: shows the next sid on the create pppoe label", () => {
    const sections = ClientFormFieldSchema({ mode: "create", nextSid: 8 });
    const username = sections
      .flatMap((section) => section.form)
      .find((field) => field.name === "pppoe_username");

    expect(username?.label).toMatchObject({
      labelText: "client.pppoe_username.label",
      mandatory: true,
      labelTrailing: "client.pppoe_username.next_sid",
      labelTrailingValues: { sid: 8 },
    });
  });

  // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «omits the next sid while creating until the number is known and while editing»।
  it("Client form schema: omits the next sid while creating until the number is known and while editing", () => {
    const pending = ClientFormFieldSchema({ mode: "create" });
    const editing = ClientFormFieldSchema({ mode: "edit", nextSid: 8 });
    const pendingUsername = pending
      .flatMap((section) => section.form)
      .find((field) => field.name === "pppoe_username");
    const editingUsername = editing
      .flatMap((section) => section.form)
      .find((field) => field.name === "pppoe_username");

    expect(pendingUsername?.label).not.toHaveProperty("labelTrailing");
    expect(editingUsername?.label).not.toHaveProperty("labelTrailing");
  });

  // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «uses the company payment deadline and falls back to day 11»।
  it("Client form schema: uses the company payment deadline and falls back to day 11", () => {
    const deadlineOf = (paymentDeadline?: unknown) => {
      const field = ClientFormFieldSchema({ mode: "create", paymentDeadline })
        .flatMap((section) => section.form)
        .find((item) => item.name === "payment_deadline");
      return field?.type === "dropdown" ? field.defaultValue : undefined;
    };

    expect(deadlineOf(5)).toBe("5");
    expect(deadlineOf("20")).toBe("20");
    expect(deadlineOf(undefined)).toBe("11");
    expect(deadlineOf(0)).toBe("11");
    expect(deadlineOf(31)).toBe("11");
  });

  // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «selects the first payment term option by default»।
  it("Client form schema: selects the first payment term option by default", () => {
    const sections = ClientFormFieldSchema({ mode: "create" });
    const paymentTerm = sections
      .flatMap((section) => section.form)
      .find((field) => field.name === "payment_term");

    expect(paymentTerm?.type).toBe("dropdown");
    if (paymentTerm?.type !== "dropdown") return;

    expect(paymentTerm.options?.[0]?.value).toBe("1");
    expect(paymentTerm.defaultValue).toBe(paymentTerm.options?.[0]?.value);
  });

  // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «fills create defaults without replacing a chosen value or numeric zero»।
  it("Client form schema: fills create defaults without replacing a chosen value or numeric zero", () => {
    const schema = ClientFormFieldSchema({ mode: "create" });
    const defaults = applyFormFieldDefaults(undefined, schema, { radios: true });

    expect(defaults).toMatchObject({
      billing_term: "prepaid",
      billing_type: "auto",
      welcome_notification: "1",
      payment_term: "1",
      invoice_day: "01",
      status: 1,
    });

    const chosen = applyFormFieldDefaults(
      {
        billing_term: "postpaid",
        billing_type: "no_bill",
        welcome_notification: "0",
        status: 0,
        payment_term: "3",
        invoice_day: "15",
      },
      schema,
      { radios: true },
    );

    expect(chosen).toMatchObject({
      billing_term: "postpaid",
      billing_type: "no_bill",
      welcome_notification: "0",
      status: 0,
      payment_term: "3",
      invoice_day: "15",
    });
  });

  // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «leaves stored billing values alone when editing»।
  it("Client form schema: leaves stored billing values alone when editing", () => {
    const schema = ClientFormFieldSchema({ mode: "edit" });
    const unchanged = applyFormFieldDefaults(
      {
        billing_term: "postpaid",
        billing_type: "manual",
        welcome_notification: 0,
      },
      schema,
    );
    const missing = applyFormFieldDefaults({ name: "kept" }, schema);

    expect(unchanged.billing_term).toBe("postpaid");
    expect(unchanged.billing_type).toBe("manual");
    expect(unchanged.welcome_notification).toBe(0);
    expect(missing).not.toHaveProperty("billing_term");
    expect(missing).not.toHaveProperty("billing_type");
    expect(missing).not.toHaveProperty("welcome_notification");
  });

  // রিসেলারের নতুন ক্লায়েন্ট সবসময় নিষ্ক্রিয় শুরু হয়, তাই রিসেলারের তৈরি ফর্মে স্ট্যাটাস ফিল্ড লুকানো থাকে কিনা যাচাই করি।
  it("Client form schema: hides the status field on create for reseller staff and keeps it for company staff", () => {
    const statusOf = (isResellerUser: boolean) =>
      ClientFormFieldSchema({ mode: "create", isResellerUser })
        .flatMap((section) => section.form)
        .find((field) => field.name === "status");

    expect(statusOf(false)?.permission).toBe(true);
    expect(statusOf(true)?.permission).toBe(false);
  });
  // প্যাকেজ তালিকা বেছে নেওয়া নেটওয়ার্কের প্যাকেজ থেকে আসে এবং নেটওয়ার্ক বদলালে প্যাকেজ মুছে যায় কিনা যাচাই করি।
  it("Client form schema: loads only the chosen network's packages and clears the package on another network", () => {
    const pkg = ClientFormFieldSchema({ mode: "create" })
      .flatMap((section) => section.form)
      .find((field) => field.name === "package_id");

    expect(pkg?.type).toBe("dropdown");
    if (pkg?.type !== "dropdown") return;
    expect(pkg.api).toBeUndefined();
    expect(pkg.dependsOn?.field).toBe("network_id");
    expect(pkg.dependsOn?.resetOnChange).toBe(true);
    expect(pkg.dependsOn?.buildApi(7)).toBe("/dropdown-network-packages/7");
  });

  // সেটিং চালু থাকলে শুধু কোম্পানির নতুন ক্লায়েন্ট তৈরিতে বিলের সময়কাল দেখায়, রিসেলার বা এডিটে দেখায় না কিনা যাচাই করি।
  it("Client form schema: shows the invoice period only on a company create with the setting on", () => {
    const periodOf = (props: Parameters<typeof ClientFormFieldSchema>[0]) =>
      ClientFormFieldSchema(props)
        .flatMap((section) => section.form)
        .find((field) => field.name === "invoice_period");

    expect(periodOf({ mode: "create", billNewClient: true })?.permission).toBe(true);
    expect(periodOf({ mode: "create", billNewClient: false })?.permission).toBe(false);
    expect(periodOf({ mode: "create", billNewClient: true, isResellerUser: true })?.permission).toBe(false);
    expect(periodOf({ mode: "edit", billNewClient: true })?.permission).toBe(false);
  });

  // বিলের সময়কাল শুধু প্যাকেজ বাছাই, অটো বিলিং ও সক্রিয় অবস্থায় দেখায় এবং লুকানো থাকলে পুরো মাস ধরে রাখে কিনা যাচাই করি।
  it("Client form schema: shows the invoice period after a package for an active auto client and keeps full month while hidden", () => {
    const period = ClientFormFieldSchema({ mode: "create", billNewClient: true })
      .flatMap((section) => section.form)
      .find((field) => field.name === "invoice_period");

    expect(period?.visibleWhen).toEqual({
      all: [{ field: "package_id" }, { field: "billing_type", equals: "auto" }, { field: "status", equals: 1 }],
      resetValue: "full_month",
    });
  });
});
