import { describe, expect, it, vi } from "vitest";
import type { RouterWifi } from "@/components/clients/router/client-router-type";
import { routerWifiPayload, routerWifiSchema } from "@/components/clients/router/client-router-wifi-dialog";

// The dialogs import the server action; it is never called here.
vi.mock("@/app/actions", () => ({ useFetch: vi.fn() }));

const NETWORKS: RouterWifi[] = [
    { network: 1, ssid: "kamol", enabled: true, can_set_password: true },
    { network: 2, ssid: "kamol-5G", enabled: true, can_set_password: false },
];

const messages = (values: Record<string, string>, networks = NETWORKS) => {
    const result = routerWifiSchema(networks).safeParse(values);
    return result.success ? [] : result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
};

describe("client router Wi-Fi form", () => {
    // নাম বা পাসওয়ার্ড কোনোটিই না বদলালে ফর্ম সেভ হতে দেয় না কি না যাচাই করি।
    it("Wi-Fi form with the same name and no password: refuses, nothing would change", () => {
        expect(messages({ network: "1", ssid: "kamol", password: "" })).toEqual([
            "ssid: client.router.errors.nothing_to_change",
        ]);
        expect(messages({ network: "1", ssid: "", password: "" })).toEqual(["ssid: client.router.errors.nothing_to_change"]);
    });

    // শুধু নতুন নাম, শুধু নতুন পাসওয়ার্ড, অথবা দুটোই দিলে ফর্ম গ্রহণ করে কি না যাচাই করি।
    it("Wi-Fi form with a new name, a new password or both: accepts each", () => {
        expect(messages({ network: "1", ssid: "kamol-home", password: "" })).toEqual([]);
        expect(messages({ network: "1", ssid: "kamol", password: "Secret-123" })).toEqual([]);
        expect(messages({ network: "1", ssid: "kamol-home", password: "Secret-123" })).toEqual([]);
    });

    // Wi-Fi-এর সীমা (নাম ৩২ অক্ষর, পাসওয়ার্ড ৮–৬৩ অক্ষর, সাধারণ অক্ষর) না মানলে ভুল দেখায় কি না যাচাই করি।
    it("Wi-Fi form outside the Wi-Fi limits: reports the name length, the password length and unusual characters", () => {
        expect(messages({ network: "1", ssid: "a".repeat(33), password: "" })).toEqual([
            "ssid: client.router.errors.ssid_length",
        ]);
        expect(messages({ network: "1", ssid: "kamol", password: "short" })).toEqual([
            "password: client.router.errors.password_length",
        ]);
        expect(messages({ network: "1", ssid: "kamol", password: "a".repeat(64) })).toEqual([
            "password: client.router.errors.password_length",
        ]);
        expect(messages({ network: "1", ssid: "কমল", password: "" })).toContain("ssid: client.router.errors.plain_text");
    });

    // যে নেটওয়ার্কে দূর থেকে পাসওয়ার্ড বদলানো যায় না, সেখানে পাসওয়ার্ড দিলে ভুল দেখায় কি না যাচাই করি।
    it("Wi-Fi form with a password for a network that cannot take one: refuses the password", () => {
        expect(messages({ network: "2", ssid: "kamol-5G", password: "Secret-123" })).toEqual([
            "password: client.router.errors.password_unsupported",
        ]);
    });

    // অনুরোধে শুধু বদলানো মানগুলো যায়, আর বাছাই করা নেটওয়ার্কের নম্বর যায় কি না যাচাই করি।
    it("Wi-Fi request body: carries the chosen network and only the name and password that changed", () => {
        expect(routerWifiPayload(NETWORKS, { network: "1", ssid: "kamol", password: "Secret-123" })).toEqual({
            network: 1,
            password: "Secret-123",
        });
        expect(routerWifiPayload(NETWORKS, { network: "2", ssid: " new-5G ", password: "" })).toEqual({
            network: 2,
            ssid: "new-5G",
        });
        expect(routerWifiPayload(NETWORKS, { ssid: "kamol-home", password: "Secret-123" })).toEqual({
            network: 1,
            ssid: "kamol-home",
            password: "Secret-123",
        });
    });
});
