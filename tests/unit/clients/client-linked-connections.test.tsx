import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ClientLinkedSection from "@/components/clients/linked/client-linked-section";
import {
    connectionIdentity,
    phoneHoldersOf,
    type LinkedClient,
} from "@/components/clients/linked/client-linked-type";

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

const office: LinkedClient = {
    id: "office-uuid",
    name: "Rahim Office",
    sid: "C-12",
    pppoe_username: "rahim_office",
    phone: "01711000001",
    status: 1,
    package: { id: 3, name: "20 Mbps" },
    total_due: 800,
    same_phone: true,
};

const shop: LinkedClient = {
    id: "shop-uuid",
    name: "Rahim Shop",
    pppoe_username: "rahim_shop",
    phone: "01811000002",
    status: 0,
    total_due: 0,
    same_phone: false,
};

describe("Linked connections", () => {
    // ফোন নম্বর আগে থেকে থাকলে API যে ক্লায়েন্টদের নাম পাঠায় শুধু সেই ক্ষেত্রেই লিংকের প্রস্তাব তৈরি হয় কি না যাচাই করি।
    it("Refused client save: only a phone number that can be linked gives the clients to link to", () => {
        const holder = { id: "home-uuid", name: "Rahim Home", pppoe_username: "rahim_home" };

        expect(phoneHoldersOf({ success: false, error: { code: "phone_linkable", clients: [holder] } })).toEqual([holder]);
        expect(phoneHoldersOf({ success: false, error: { code: "phone_other_owner", clients: [holder] } })).toEqual([]);
        expect(phoneHoldersOf({ success: false, error: { code: "phone_linkable" } })).toEqual([]);
        expect(phoneHoldersOf({ success: false, error: { code: "phone_linkable", clients: [{ name: "No id" }, null] } })).toEqual([]);
        expect(phoneHoldersOf(null)).toEqual([]);
    });

    // সংযোগের পরিচয়ে SID ও PPPoE ইউজারনেমের যেটি আছে সেটিই দেখায় কি না যাচাই করি।
    it("Connection identity: shows the Client ID and the PPPoE username, whichever exist", () => {
        expect(connectionIdentity({ sid: "C-12", pppoe_username: "rahim_office" })).toBe("C-12 · rahim_office");
        expect(connectionIdentity({ sid: null, pppoe_username: "rahim_shop" })).toBe("rahim_shop");
        expect(connectionIdentity({})).toBe("");
    });

    // ক্লায়েন্ট ভিউতে লিংক করা সংযোগগুলো নাম, অবস্থা, বকেয়া ও "একই নম্বর" চিহ্নসহ দেখায় এবং নামে ক্লিক করলে সেই ক্লায়েন্ট খোলে কি না যাচাই করি।
    it("Client view linked connections: lists each connection with status, due and the same-number mark, and opens it on click", () => {
        const onOpen = vi.fn();
        render(<ClientLinkedSection linked={[office, shop]} onOpen={onOpen} />);

        expect(screen.getByText("(2)")).toBeTruthy();
        expect(screen.getByText("C-12 · rahim_office")).toBeTruthy();
        expect(screen.getByText("৳800")).toBeTruthy();
        expect(screen.getByText("৳0")).toBeTruthy();
        expect(screen.getAllByText("client.link.same_number")).toHaveLength(1);
        expect(screen.getByText("common.active")).toBeTruthy();
        expect(screen.getByText("common.inactive")).toBeTruthy();
        expect(screen.queryByTestId("client-unlink")).toBeNull();

        fireEvent.click(screen.getByText("Rahim Shop"));
        expect(onOpen).toHaveBeenCalledWith("shop-uuid");
    });

    // ক্লায়েন্ট তৈরির অনুমতি থাকলেই কেবল "লিংক সরান" বোতাম দেখায় এবং সেটি চাপলে নিশ্চিতকরণ খোলে কি না যাচাই করি।
    it("Client view linked connections with the Create client permission: the Unlink button is shown and asks to unlink", () => {
        const onUnlink = vi.fn();
        render(<ClientLinkedSection linked={[office]} onOpen={vi.fn()} onUnlink={onUnlink} />);

        fireEvent.click(screen.getByTestId("client-unlink"));
        expect(onUnlink).toHaveBeenCalledTimes(1);
    });
});
