import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useCanBulkRecharge } from "@/components/clients/bulk-recharge/bulk-recharge-button";

const state = vi.hoisted(() => ({ reseller: true, allowed: new Set<string>() }));

vi.mock("@/context/app-provider", () => ({
    useProfile: () => ({ profile: state.reseller ? { reseller: { uuid: "r-1" } } : {} }),
    usePermissions: () => ({ hasPermission: (permission: string) => state.allowed.has(permission) }),
}));

vi.mock("next/dynamic", () => ({ default: () => () => null }));

describe("Bulk recharge toolbar icon", () => {
    beforeEach(() => {
        state.reseller = true;
        state.allowed = new Set(["clients.wallet-recharge"]);
    });

    // রিচার্জ পারমিশন থাকা রিসেলার স্টাফ আইকন দেখে।
    it("Bulk recharge icon: show it to a reseller staff who may recharge a client", () => {
        expect(renderHook(() => useCanBulkRecharge()).result.current).toBe(true);
    });

    // রিচার্জ পারমিশন না থাকলে রিসেলার স্টাফও আইকন দেখে না।
    it("Bulk recharge icon: hide it from a reseller staff without a recharge permission", () => {
        state.allowed = new Set(["clients.access"]);
        expect(renderHook(() => useCanBulkRecharge()).result.current).toBe(false);
    });

    // কোম্পানির স্টাফ সব পারমিশন থাকলেও আইকন দেখে না।
    it("Bulk recharge icon: hide it from company staff, whatever their permissions", () => {
        state.reseller = false;
        state.allowed = new Set(["clients.wallet-recharge", "clients.advanced-payment", "wallets.access"]);
        expect(renderHook(() => useCanBulkRecharge()).result.current).toBe(false);
    });
});
