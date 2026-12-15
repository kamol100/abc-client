import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useCanBulkRecharge } from "@/components/clients/bulk-recharge/bulk-recharge-button";

const state = vi.hoisted(() => ({ allowed: new Set<string>() }));

vi.mock("@/context/app-provider", () => ({
    usePermissions: () => ({ hasPermission: (permission: string) => state.allowed.has(permission) }),
}));

vi.mock("next/dynamic", () => ({ default: () => () => null }));

describe("Bulk recharge toolbar icon", () => {
    beforeEach(() => {
        state.allowed = new Set(["clients.bulk-recharge"]);
    });

    // বাল্ক রিচার্জ পারমিশন থাকা স্টাফ আইকন দেখে (API এটি শুধু রিসেলারের স্টাফকে দেয়)।
    it("Bulk recharge icon: show it to a staff member holding the bulk recharge permission", () => {
        expect(renderHook(() => useCanBulkRecharge()).result.current).toBe(true);
    });

    // এক ক্লায়েন্ট রিচার্জের সব পারমিশন থাকলেও বাল্ক রিচার্জ পারমিশন ছাড়া আইকন দেখা যায় না।
    it("Bulk recharge icon: hide it from a staff member who may only recharge one client at a time", () => {
        state.allowed = new Set(["clients.wallet-recharge", "clients.advanced-payment", "client-wallet.recharge", "wallets.access"]);
        expect(renderHook(() => useCanBulkRecharge()).result.current).toBe(false);
    });
});
