import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useClientMenuItems } from "@/hooks/use-client-menu-items";

const granted = vi.hoisted(() => ({ names: [] as string[] }));

vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@/context/app-provider", () => ({
    usePermissions: () => ({
        permissions: granted.names,
        hasPermission: (name: string) => granted.names.includes(name),
    }),
}));

const urls = () => renderHook(() => useClientMenuItems()).result.current.map((item) => item.url);

describe("client portal menu", () => {
    // প্রোফাইলে client.router অনুমতি থাকলেই শুধু "আমার রাউটার" মেনুতে আসে কি না যাচাই করি।
    it("Client menu: shows My router only when the profile carries the client.router permission", () => {
        granted.names = ["client.dashboard", "client.invoices", "client.traffic-report", "client.tickets"];
        expect(urls()).not.toContain("/client/router");

        granted.names = [...granted.names, "client.router"];
        expect(urls()).toEqual([
            "/client/dashboard",
            "/client/invoices",
            "/client/payments",
            "/client/traffic-report",
            "/client/router",
            "/client/tickets",
        ]);
    });

    // প্রোফাইল কোনো অনুমতি না পাঠালে বাকি মেনু দেখায়, কিন্তু "আমার রাউটার" দেখায় না কি না যাচাই করি।
    it("Client menu: keeps My router hidden when the profile sent no permissions at all", () => {
        granted.names = [];
        expect(urls()).toContain("/client/dashboard");
        expect(urls()).not.toContain("/client/router");
    });
});
