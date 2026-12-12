import { describe, expect, it } from "vitest";
import { resellerFormPayload } from "@/components/resellers/reseller-form-payload";


const values = {
    name: "Demo Reseller",
    username: "demo",
    password: "123456",
    avatar: "a.png",
    nid_front: "f.png",
    nid_back: "b.png",
    nid: "123",
};

describe("resellerFormPayload", () => {
    // এডিট ফর্ম লোড হওয়া পাসওয়ার্ড আবার API-তে পাঠায় না, যাতে লগইন পাসওয়ার্ড বদলে না যায়।
    it("Reseller form payload: edit leaves out the password and the images", () => {
        expect(resellerFormPayload(values, "edit")).toEqual({ name: "Demo Reseller", username: "demo" });
    });

    // নতুন রিসেলার তৈরির সময় পাসওয়ার্ড পাঠানো হয় কিনা যাচাই করি।
    it("Reseller form payload: create keeps the password and leaves out the images", () => {
        expect(resellerFormPayload(values, "create")).toEqual({
            name: "Demo Reseller",
            username: "demo",
            password: "123456",
        });
    });
});
