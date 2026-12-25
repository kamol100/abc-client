import { describe, expect, it } from "vitest";
import { guestErrorKey } from "@/components/login-support/login-support-api";
import {
    EMPTY_CONFIG,
    guestStatus,
    publicView,
    validContactNumber,
    validGuestPhone,
    type LoginSupportConfig,
} from "@/components/login-support/login-support-model";

const config: LoginSupportConfig = {
    ...EMPTY_CONFIG,
    enabled: true,
    tickets_enabled: true,
    chat_enabled: false,
    contacts: [
        { id: "c1", label: { en: "Support", bn: "" }, number: "01712345678", enabled: true },
        { id: "c2", label: { en: "Hidden", bn: "" }, number: "01812345678", enabled: false },
    ],
    types: [
        { id: "t1", name: { en: "Can't sign in", bn: "" }, ticket: true, chat: true },
        { id: "t2", name: { en: "Chat only", bn: "" }, ticket: false, chat: true },
    ],
};

describe("login page support model", () => {
    // প্রিভিউ লগইন পেজের মতোই শুধু চালু অংশ দেখায় কিনা যাচাই করি।
    it("Login support preview: shows only shown numbers and the request kinds switched on", () => {
        const view = publicView(config);
        expect(view.contacts.map((contact) => contact.id)).toEqual(["c1"]);
        expect(view.chat_enabled).toBe(false);
        expect(view.tickets_enabled).toBe(true);
        expect(view.types).toEqual([{ id: "t1", name: { en: "Can't sign in", bn: "" }, ticket: true, chat: false }]);
    });

    // অতিথির ব্যাজে থ্রেডের অবস্থা সঠিক চার ভাগে দেখায় কিনা যাচাই করি।
    it("Login support status: groups thread statuses into open, resolved, closed and moved", () => {
        expect(["open", "in_progress", "waiting_for_requester"].map(guestStatus)).toEqual(["open", "open", "open"]);
        expect(guestStatus("resolved")).toBe("resolved");
        expect(guestStatus("closed")).toBe("closed");
        expect(guestStatus("converted")).toBe("converted");
    });

    // অতিথির মোবাইল নম্বর ও প্ল্যাটফর্মের হোয়াটসঅ্যাপ নম্বর যাচাই ঠিক আছে কিনা দেখি।
    it("Login support phone checks: accept Bangladeshi mobiles for guests and plain numbers for WhatsApp", () => {
        expect(validGuestPhone("01711000111")).toBe(true);
        expect(validGuestPhone("+880 1711-000111")).toBe(true);
        expect(validGuestPhone("0171100011")).toBe(false);
        expect(validContactNumber("+880 1712-345678")).toBe(true);
        expect(validContactNumber("call me")).toBe(false);
    });

    // সার্ভারের প্রত্যাখ্যান কোড অতিথির ভাষার বার্তায় রূপান্তর হয় কিনা যাচাই করি।
    it("Login support errors: turns refusal codes into guest messages and unknown ones into a general failure", () => {
        expect(guestErrorKey("login_support.too_many_open")).toBe("login_support.errors.too_many_open");
        expect(guestErrorKey("too_many_requests")).toBe("login_support.errors.too_many_starts");
        expect(guestErrorKey("platform_support.closed")).toBe("login_support.errors.closed");
        expect(guestErrorKey(null)).toBe("login_support.errors.failed");
    });
});
