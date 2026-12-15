import { describe, expect, it } from "vitest";
import { permissionsForRole } from "@/components/permissions/permission-type";

const catalog = [
    { name: "clients.access" },
    { name: "clients.bulk-recharge", reseller_only: true },
    { name: "wallets.access", reseller_only: false },
];

describe("Permissions a role can be given", () => {
    // কোম্পানির রোলের তালিকায় রিসেলারের নিজস্ব পারমিশন থাকে না, বাকিগুলো থাকে।
    it("Company role: list every permission except a reseller's own", () => {
        expect(permissionsForRole(catalog, false).map((permission) => permission.name)).toEqual(["clients.access", "wallets.access"]);
    });

    // রিসেলারের রোলের তালিকায় রিসেলারের নিজস্ব পারমিশনসহ সব পারমিশন থাকে।
    it("Reseller role: list every permission, a reseller's own included", () => {
        expect(permissionsForRole(catalog, true).map((permission) => permission.name)).toEqual([
            "clients.access",
            "clients.bulk-recharge",
            "wallets.access",
        ]);
    });
});
