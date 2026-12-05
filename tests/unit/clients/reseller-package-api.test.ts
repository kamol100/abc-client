import { describe, expect, it } from "vitest";
import { resellerPackagesApi } from "@/components/clients/reseller-package-api";

describe("resellerPackagesApi", () => {
    // রিসেলারের প্যাকেজ তালিকার ঠিকানা যাচাই করি: ক্লায়েন্টের নেটওয়ার্ক জানা থাকলে সেই নেটওয়ার্কের প্যাকেজই চাওয়া হয়।
    it("Reseller package list: asks for the reseller's packages on the client's network", () => {
        expect(resellerPackagesApi(7, 4)).toBe("/dropdown-network-packages/4?reseller=7");
    });

    // নেটওয়ার্ক জানা না থাকলে রিসেলারের সব প্যাকেজ চাওয়া হয়।
    it("Reseller package list: asks for all of the reseller's packages when the network is unknown", () => {
        expect(resellerPackagesApi("7")).toBe("/dropdown-network-packages?reseller=7");
        expect(resellerPackagesApi(7, null)).toBe("/dropdown-network-packages?reseller=7");
    });
});
