import { describe, expect, it } from "vitest";
import {
    ownPackagesApi,
    ResellerRestoreSchema,
    restorablePackageId,
} from "@/components/archived-clients/archived-client-type";

describe("reseller restore of an archived client", () => {
    // উদ্দেশ্য: ক্লায়েন্টের আগের প্যাকেজ রিসেলারের নিজের হলে সেটিই আগে থেকে সিলেক্ট থাকে।
    it("selects the client's package when it is one of the reseller's own", () => {
        expect(restorablePackageId({ package: { id: 31, name: "10 Mbps" } }, [12, 31])).toBe(31);
    });

    // উদ্দেশ্য: প্যাকেজ না থাকলে বা অন্য মালিকের হলে ফিল্ড খালি থাকে, যাতে ব্যবহারকারী বেছে নেন।
    it("leaves the package empty when the client has none or it is not the reseller's", () => {
        expect(restorablePackageId({ package: null }, [12, 31])).toBeNull();
        expect(restorablePackageId({}, [12, 31])).toBeNull();
        expect(restorablePackageId({ package: { id: 99, name: "Company 10 Mbps" } }, [12, 31])).toBeNull();
    });

    // উদ্দেশ্য: প্যাকেজ ছাড়া রিস্টোর ফর্ম সাবমিট হয় না।
    it("refuses the form without a package and accepts it with one", () => {
        for (const empty of [null, undefined, ""]) {
            const result = ResellerRestoreSchema.safeParse({ package_id: empty });
            expect(result.success).toBe(false);
            expect(result.error?.issues[0]?.message).toBe("archived_client.package.errors.required");
        }
        expect(ResellerRestoreSchema.parse({ package_id: 31 })).toEqual({ package_id: 31 });
    });

    // উদ্দেশ্য: প্যাকেজের তালিকা ক্লায়েন্টের নেটওয়ার্কের হয়; নেটওয়ার্ক না থাকলে সব নিজের প্যাকেজ।
    it("lists the packages of the client's network, or all own packages without one", () => {
        expect(ownPackagesApi(4)).toBe("/dropdown-network-packages/4");
        expect(ownPackagesApi(null)).toBe("/dropdown-network-packages");
        expect(ownPackagesApi(undefined)).toBe("/dropdown-network-packages");
    });
});
