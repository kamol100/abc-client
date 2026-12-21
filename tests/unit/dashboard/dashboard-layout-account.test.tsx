import { beforeEach, describe, expect, it, vi } from "vitest";

const useFetchMock = vi.fn();
const redirectMock = vi.fn((path: string) => {
  throw new Error(`NEXT_REDIRECT:${path}`);
});

vi.mock("@/app/actions", () => ({ useFetch: (args: unknown) => useFetchMock(args) }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => redirectMock(path) }));
// The layout's children never render here: it redirects first.
vi.mock("@/components/app-sidebar", () => ({ AppSidebar: () => null }));
vi.mock("@/components/page-container", () => ({ default: () => null }));
vi.mock("@/components/ui/sidebar", () => ({ SidebarInset: () => null, SidebarProvider: () => null }));
vi.mock("@/context/app-provider", () => ({ default: () => null }));
vi.mock("@/context/table-layout-provider", () => ({ TableLayoutProvider: () => null }));
vi.mock("@radix-ui/react-tooltip", () => ({ TooltipProvider: () => null }));
vi.mock("@/components/platform-support/support-launcher", () => ({ SupportRuntime: () => null }));
vi.mock("@/components/themes/theme-account-sync", () => ({ ThemeAccountSync: () => null }));
vi.mock("@/components/clients/view-mode/client-view-overlay-host", () => ({ default: () => null }));
vi.mock("@/components/login/browser-close-logout", () => ({ BrowserCloseLogout: () => null }));
vi.mock("@/components/login/idle-logout", () => ({ IdleLogout: () => null }));

import DashboardLayout from "@/app/(dashboard)/layout";

describe("staff dashboard layout with a subscriber session", () => {
  beforeEach(() => {
    useFetchMock.mockReset();
    redirectMock.mockClear();
  });

  // গ্রাহকের সেশনে স্টাফ ড্যাশবোর্ড খুললে (API 403 staff_only) গ্রাহক পোর্টালে পাঠানো হয় কিনা যাচাই।
  it("Dashboard layout: sends a subscriber session to the customer portal when the API says staff only", async () => {
    useFetchMock.mockResolvedValue({ success: false, status: 403, code: "staff_only" });

    await expect(DashboardLayout({ children: null })).rejects.toThrow("NEXT_REDIRECT:/client/dashboard");
    expect(useFetchMock).toHaveBeenCalledWith({ url: "/user-settings" });
  });

  // অন্য ব্যর্থতায় আগের মতোই সেশন-মেয়াদোত্তীর্ণ পেজে পাঠানো হয় কিনা যাচাই।
  it("Dashboard layout: still sends other failures to the session expired page", async () => {
    useFetchMock.mockResolvedValue({ success: false, status: 401, message: "Unauthenticated." });

    await expect(DashboardLayout({ children: null })).rejects.toThrow("NEXT_REDIRECT:/api/session-expired");
  });
});
