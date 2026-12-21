import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RouterSetup, { type RouterSetup as Setup } from "@/components/client-routers/router-setup";

const api = vi.hoisted(() => ({
    result: {} as { data?: unknown; isLoading?: boolean; isError?: boolean },
    queries: [] as Array<{ url: string; enabled?: boolean }>,
    mutations: [] as Array<{ url: string; method?: string }>,
}));
const session = vi.hoisted(() => ({ permissions: [] as string[], reseller: null as { id: number } | null }));
const copyTextToClipboard = vi.hoisted(() => vi.fn<(value: string) => Promise<boolean>>());

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string, values?: Record<string, unknown>) => (values ? `${key}:${JSON.stringify(values)}` : key),
    }),
}));

vi.mock("@/hooks/use-api-query", () => ({
    default: (options: { url: string; enabled?: boolean }) => {
        api.queries.push(options);
        return api.result;
    },
}));

vi.mock("@/hooks/use-api-mutation", () => ({
    default: (options: { url: string; method?: string }) => ({
        mutate: () => api.mutations.push(options),
        isPending: false,
    }),
}));

vi.mock("@/context/app-provider", () => ({
    usePermissions: () => ({ hasPermission: (name: string) => session.permissions.includes(name) }),
    useProfile: () => ({ profile: { reseller: session.reseller } }),
}));

vi.mock("@/lib/helper/helper", async (original) => ({
    ...(await original<typeof import("@/lib/helper/helper")>()),
    copyTextToClipboard,
}));

vi.mock("react-toastify", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const READY: Setup = {
    enabled: true,
    acs_url: "https://acs.isptik.com:7547",
    inform_interval: 300,
    account: { username: "c5-ab12cd34", password: "S3cretPassw0rdForRouters" },
};

const show = (setup: Setup) => {
    api.result = { data: { success: true, data: setup } };
};

describe("RouterSetup", () => {
    beforeEach(() => {
        api.queries = [];
        api.mutations = [];
        session.permissions = ["client-routers.setup"];
        session.reseller = null;
        copyTextToClipboard.mockReset();
        show(READY);
    });

    // সেটআপ পেজে ACS ঠিকানা, ইউজারনেম, পাসওয়ার্ড এবং রাউটারে বসানোর ধাপগুলো দেখায় কি না যাচাই করি।
    it("Router setup page with a login: shows the ACS URL, username and password and the steps for the router", () => {
        render(<RouterSetup />);

        expect(screen.getByTestId("router-setup-url")).toHaveTextContent("https://acs.isptik.com:7547");
        expect(screen.getByTestId("router-setup-username")).toHaveTextContent("c5-ab12cd34");
        expect(screen.getByTestId("router-setup-password")).toHaveTextContent("S3cretPassw0rdForRouters");
        expect(screen.getByTestId("router-setup-note")).toHaveTextContent("client_routers.setup.ready");
        expect(screen.getByText('client_routers.setup.steps.interval:{"seconds":300}')).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /client_routers\.setup\.create/ })).not.toBeInTheDocument();
        expect(api.queries.at(-1)).toMatchObject({ url: "client-routers/setup", enabled: true });
    });

    // কপি বোতাম চাপলে সেই সারির মানটি কপি হয় কি না যাচাই করি।
    it("Router setup page copy button: copies the value of its own row", async () => {
        const user = userEvent.setup();
        copyTextToClipboard.mockResolvedValue(true);
        render(<RouterSetup />);

        await user.click(screen.getByRole("button", { name: "client_routers.setup.copy: client_routers.setup.password" }));

        expect(copyTextToClipboard).toHaveBeenCalledWith("S3cretPassw0rdForRouters");
    });

    // কোম্পানির লগইন না থাকলে কোম্পানির স্টাফ "লগইন তৈরি করুন" বোতাম পায় এবং চাপলে তৈরির অনুরোধ যায় কি না যাচাই করি।
    it("Router setup page without a login, company staff: offers Create login and sends the request", async () => {
        const user = userEvent.setup();
        show({ ...READY, account: null });
        render(<RouterSetup />);

        expect(screen.getByTestId("router-setup-note")).toHaveTextContent("client_routers.setup.no_login");
        expect(screen.getByTestId("router-setup-username")).toHaveTextContent("—");
        await user.click(screen.getByRole("button", { name: /client_routers\.setup\.create/ }));

        expect(api.mutations).toEqual([expect.objectContaining({ url: "/client-routers/setup", method: "POST" })]);
    });

    // রিসেলারের স্টাফ লগইন তৈরি করতে পারে না: বোতাম দেখায় না, কোম্পানিকে বলতে বলে কি না যাচাই করি।
    it("Router setup page without a login, reseller staff: no Create login, asks to contact the company", () => {
        session.reseller = { id: 7 };
        show({ ...READY, account: null });
        render(<RouterSetup />);

        expect(screen.getByTestId("router-setup-note")).toHaveTextContent("client_routers.setup.no_login_reseller");
        expect(screen.queryByRole("button", { name: /client_routers\.setup\.create/ })).not.toBeInTheDocument();
    });

    // রাউটার নিয়ন্ত্রণ চালু না থাকলে তা জানায় এবং লগইন তৈরির বোতাম দেখায় না কি না যাচাই করি।
    it("Router setup page while router control is off: says so and offers no Create login", () => {
        show({ enabled: false, acs_url: null, inform_interval: 300, account: null });
        render(<RouterSetup />);

        expect(screen.getByTestId("router-setup-note")).toHaveTextContent("client_routers.setup.off");
        expect(screen.queryByRole("button", { name: /client_routers\.setup\.create/ })).not.toBeInTheDocument();
    });

    // তথ্য আসার আগে তিনটি সারিই জায়গা ধরে রাখে, যাতে পরে কিছু না সরে, তা যাচাই করি।
    it("Router setup page while loading: keeps the three rows in place", () => {
        api.result = { isLoading: true };
        render(<RouterSetup />);

        expect(screen.getByTestId("router-setup-login").children).toHaveLength(3);
        expect(screen.queryByTestId("router-setup-url")).not.toBeInTheDocument();
    });

    // সেটআপের অনুমতি না থাকলে পেজে কিছুই দেখায় না এবং API-তে অনুরোধ যায় না কি না যাচাই করি।
    it("Router setup page without the setup permission: shows nothing and does not ask the API", () => {
        session.permissions = [];
        const { container } = render(<RouterSetup />);

        expect(container).toBeEmptyDOMElement();
        expect(api.queries.at(-1)).toMatchObject({ enabled: false });
    });
});
