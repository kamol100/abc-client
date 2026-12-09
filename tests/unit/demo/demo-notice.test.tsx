import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DemoBanner } from "@/components/demo/demo-banner";
import { DemoPayNote } from "@/components/demo/demo-pay-note";
import { parseApiError, subscriptionErrorKey } from "@/lib/helper/helper";
import type { DemoNotice } from "@/types/app";

const demo: DemoNotice = {
    reset_at: "03:00",
    timezone: "Asia/Dhaka",
    sms: "test",
    bkash_sandbox: { wallet: "01770618575", otp: "123456", pin: "12121" },
};

describe("Demo tenant notice", () => {
    // ডেমো ব্যানারে SMS টেস্ট মোড ও বন্ধ থাকা কাজের কথা দেখায়, রিসেটের সময় দেখায় না, তা যাচাই করি।
    it("Demo banner: shows the SMS test mode and limits lines, not the reset time", () => {
        render(<DemoBanner demo={demo} />);

        const banner = screen.getByRole("note");
        expect(banner).toHaveTextContent("demo.banner.title");
        expect(banner).not.toHaveTextContent("demo.banner.reset");
        expect(banner).toHaveTextContent("demo.banner.sms");
        expect(banner).toHaveTextContent("demo.banner.limits");
    });

    // ডেমো ক্লায়েন্টের বিলে bKash স্যান্ডবক্সের ওয়ালেট, OTP ও PIN দেখায় কি না যাচাই করি।
    it("Demo pay note: shows the sandbox wallet, OTP and PIN", () => {
        render(<DemoPayNote demo={demo} />);

        expect(screen.getByText("01770618575")).toBeInTheDocument();
        expect(screen.getByText("123456")).toBeInTheDocument();
        expect(screen.getByText("12121")).toBeInTheDocument();
    });

    // সাধারণ কোম্পানির বিলে বা স্যান্ডবক্স না থাকলে নোটটি দেখায় না, তা যাচাই করি।
    it("Demo pay note: shows nothing without sandbox details", () => {
        const { container, rerender } = render(<DemoPayNote demo={null} />);
        expect(container).toBeEmptyDOMElement();

        rerender(<DemoPayNote demo={{ ...demo, bkash_sandbox: null }} />);
        expect(container).toBeEmptyDOMElement();
    });

    // ডেমোতে বন্ধ থাকা কাজের API উত্তর অনুবাদযোগ্য বার্তায় রূপ নেয় কি না যাচাই করি।
    it("Demo blocked action: maps the API code to the demo message key", () => {
        expect(subscriptionErrorKey("demo_restricted")).toBe("demo.action_blocked");
        expect(parseApiError({ code: "demo_restricted", message: "Deleting is turned off in the demo." })).toBe("demo.action_blocked");
    });
});
