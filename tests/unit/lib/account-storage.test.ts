import { beforeEach, describe, expect, it } from "vitest";
import { accountStorageKey, readAccountStorage, writeAccountStorage } from "@/lib/account-storage";

describe("account storage", () => {
    beforeEach(() => {
        localStorage.clear();
    });

    // একই ব্রাউজারে দুই অ্যাকাউন্টের পছন্দ আলাদা থাকে: একজনের সংরক্ষিত মান অন্যজন পায় না।
    it("Account storage: keep each account's saved value apart on the same browser", () => {
        writeAccountStorage("tableLayoutMode", 7, "full");
        writeAccountStorage("tableLayoutMode", 9, "fixed");

        expect(readAccountStorage("tableLayoutMode", 7)).toBe("full");
        expect(readAccountStorage("tableLayoutMode", 9)).toBe("fixed");
        expect(readAccountStorage("tableLayoutMode", 11)).toBeNull();
        expect(localStorage.getItem(accountStorageKey("tableLayoutMode", 7))).toBe("full");
    });

    // অ্যাকাউন্টের নিজের মান না থাকলে আগের (অ্যাকাউন্ট ছাড়া) মান থেকে শুরু করে; নিজের মান সংরক্ষণের পর সেটিই পায়।
    it("Account storage: start an account from the value saved before preferences were per account, then use its own", () => {
        localStorage.setItem("tableLayoutMode", "full");

        expect(readAccountStorage("tableLayoutMode", 7)).toBe("full");

        writeAccountStorage("tableLayoutMode", 7, "fixed");

        expect(readAccountStorage("tableLayoutMode", 7)).toBe("fixed");
        expect(localStorage.getItem("tableLayoutMode")).toBe("full");
    });

    // অ্যাকাউন্ট না থাকলে (সাইন-ইন ছাড়া পেজ) আগের মতো সরাসরি কী-তে পড়ে ও লেখে।
    it("Account storage: read and write the bare key when there is no account", () => {
        writeAccountStorage("tableLayoutMode", null, "full");

        expect(localStorage.getItem("tableLayoutMode")).toBe("full");
        expect(readAccountStorage("tableLayoutMode", null)).toBe("full");
    });
});
