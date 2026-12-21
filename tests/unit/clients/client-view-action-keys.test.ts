import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useClientViewActionKeys } from "@/components/clients/workspace/client-view-action-keys";

const granted = vi.hoisted(() => ({ names: [] as string[] }));

vi.mock("@/context/app-provider", () => ({
    usePermissions: () => ({ hasPermission: (name: string) => granted.names.includes(name) }),
    useProfile: () => ({ profile: { reseller: null } }),
}));

vi.mock("@/components/clients/client-lock-permission", () => ({ useCanLockClients: () => false }));

describe("client view actions: change package and reset session", () => {
    beforeEach(() => {
        granted.names = [];
    });

    // প্যাকেজ বদল ও সেশন রিসেটের অনুমতি না থাকলে ক্লায়েন্ট ভিউতে বোতাম দুটি দেখা যায় না কি না যাচাই করি।
    it("Client view without the package and session permissions: Change package and Reset session are hidden", () => {
        granted.names = ["clients.access", "clients.show", "clients.edit"];

        const { result } = renderHook(() => useClientViewActionKeys());

        expect(result.current.allowed.package).toBe(false);
        expect(result.current.allowed.reset).toBe(false);
        expect(result.current.others).not.toContain("package");
        expect(result.current.others).not.toContain("reset");
    });

    // অনুমতি থাকলে বোতাম দুটি আবার দেখা যায় এবং অন্য বোতাম প্রভাবিত হয় না কি না যাচাই করি।
    it("Client view with the package and session permissions: Change package and Reset session are shown", () => {
        granted.names = ["clients.change.package", "clients.reset.session"];

        const { result } = renderHook(() => useClientViewActionKeys());

        expect(result.current.others).toEqual(["package", "reset"]);
    });

    // ক্লায়েন্ট তৈরির অনুমতি থাকলেই কেবল ক্লায়েন্ট ভিউতে "সংযোগ লিংক করুন" কাজটি দেখা যায় কি না যাচাই করি।
    it("Client view with the Create client permission: Link connection is shown, and hidden without it", () => {
        granted.names = ["clients.edit"];
        expect(renderHook(() => useClientViewActionKeys()).result.current.others).not.toContain("link");

        granted.names = ["clients.edit", "clients.create"];
        expect(renderHook(() => useClientViewActionKeys()).result.current.others).toEqual(["edit", "link"]);
    });

    // পেমেন্ট লিংকের অনুমতি থাকলে ক্লায়েন্ট ভিউতে অন্য কাজগুলোর প্রথমে "পেমেন্ট লিংক" দেখা যায়, না থাকলে দেখা যায় না কি না যাচাই করি।
    it("Client view with the Payment link permission: Payment link comes first among the other actions, and is hidden without it", () => {
        granted.names = ["clients.edit"];
        expect(renderHook(() => useClientViewActionKeys()).result.current.others).not.toContain("pay_link");

        granted.names = ["clients.edit", "clients.payment-link"];
        expect(renderHook(() => useClientViewActionKeys()).result.current.others).toEqual(["pay_link", "edit"]);
    });

    // রাউটার দেখার অনুমতি থাকলেই কেবল ক্লায়েন্ট ভিউতে "রাউটার" কাজটি দেখা যায়, ONU-র পরে, তা যাচাই করি।
    it("Client view with the client router permission: Router is shown after Bind ONU, and hidden without it", () => {
        granted.names = ["clients.onu-bind", "clients.create"];
        expect(renderHook(() => useClientViewActionKeys()).result.current.others).toEqual(["onu", "link"]);

        granted.names = ["clients.onu-bind", "clients.create", "client-routers.view"];
        expect(renderHook(() => useClientViewActionKeys()).result.current.others).toEqual(["onu", "router", "link"]);
    });
});
