import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PermissionEntityForm from "@/components/permissions/permission-entity-form";

const useFetch = vi.hoisted(() => vi.fn());

vi.mock("@/app/actions", () => ({ useFetch }));
const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("react-toastify", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const viewport = vi.hoisted(() => ({ mobile: false }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => viewport.mobile }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));
vi.mock("@/context/app-provider", () => ({
  useSetting: () => undefined,
}));

type Call = { url: string; method?: string; data?: { role_id: number; permission: string[] } };

function renderForm(entityId = "u-1", userType: "user" | "reseller" = "user") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PermissionEntityForm entityId={entityId} userType={userType} />
    </QueryClientProvider>,
  );
}

describe("PermissionEntityForm", () => {
  beforeEach(() => {
    useFetch.mockReset();
    push.mockReset();
    useFetch.mockImplementation(async ({ url, method, data }: Call) => {
      if (url === "/permissions") {
        return {
          success: true,
          data: ["clients.access", "clients.create", "invoices.access", "dashboard-card.expense", "dashboard-card.reseller"].map(
            (name) => ({ name }),
          ),
        };
      }
      if (url === "/user-permissions/u-1") return { success: true, data: { role_id: 7, permissions: ["clients.access"], name: "Karim" } };
      if (url === "/reseller-permissions/r-1") {
        return {
          success: true,
          data: {
            role_id: 9,
            permissions: ["clients.access", "dashboard-card.expense"],
            hidden_permissions: ["dashboard-card.expense", "dashboard-card.reseller"],
            name: "Somrat",
          },
        };
      }
      if (url === "/dropdown-resellers/company") {
        return { success: true, data: [{ id: 1, uuid: "r-1", name: "Somrat" }, { id: 2, uuid: "r-2", name: "Rahim" }] };
      }
      if (url === "/staff-account") return { success: true, data: { settings: { pinned_permission_groups: [] } } };
      if (url === "/permission-add" && method === "POST") return { success: true, data: ["clients.access", ...(data?.permission ?? [])] };
      if (url === "/permission-remove" && method === "POST") return { success: true, data: [] };
      throw new Error(`unexpected ${method ?? "GET"} ${url}`);
    });
  });

  // ব্যবহারকারীর অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows the group panel and grants through the entity's role as before»।
  it("Permission entity form: shows the group panel and grants through the entity's role as before", async () => {
    const user = userEvent.setup();
    renderForm();

    const create = await screen.findByRole("checkbox", { name: /clients\.create/ });
    await waitFor(() => expect(create).toBeEnabled());
    expect(screen.getByRole("checkbox", { name: /clients\.access/ })).toBeChecked();
    expect(screen.getByRole("link", { name: "permission.back" })).toHaveAttribute("href", "/users");
    expect(screen.getByTitle("Karim")).toHaveTextContent("user:Karim");

    await user.click(create);
    await waitFor(() =>
      expect(useFetch).toHaveBeenCalledWith({
        url: "/permission-add",
        method: "POST",
        data: { role_id: 7, permission: ["clients.create"] },
      }),
    );

    const nav = screen.getByRole("navigation", { name: "permission.groups" });
    // A company user's page still lists the dashboard card group.
    expect(within(nav).getAllByRole("listitem")).toHaveLength(3);
  });

  // ব্যবহারকারীর অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «revokes a whole group with the group checkbox»।
  it("Permission entity form: revokes a whole group with the group checkbox", async () => {
    const user = userEvent.setup();
    renderForm();

    await screen.findByRole("checkbox", { name: /clients\.create/ });
    await user.click(await screen.findByRole("checkbox", { name: /clients\.create/ }));
    await waitFor(() => expect(screen.getByRole("checkbox", { name: "clients" })).toBeChecked());

    await user.click(screen.getByRole("checkbox", { name: "clients" }));
    await waitFor(() =>
      expect(useFetch).toHaveBeenCalledWith({
        url: "/permission-remove",
        method: "POST",
        data: { role_id: 7, permission: ["clients.access", "clients.create"] },
      }),
    );
  });

  // রিসেলারের অনুমতি পাতায় রিসেলার বদলানো যাচাই করি: বর্তমান রিসেলার নির্বাচিত থাকে, অন্য রিসেলার বাছলে তার অনুমতি পাতা খোলে।
  it("Permission entity form: reseller dropdown shows the current reseller and opens the reseller picked from it", async () => {
    const user = userEvent.setup();
    renderForm("r-1", "reseller");

    expect(await screen.findByText("Somrat")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "permission.back" })).toHaveAttribute("href", "/resellers");

    await user.click(screen.getByRole("combobox"));
    await user.click(await screen.findByText("Rahim"));

    expect(push).toHaveBeenCalledWith("/permissions/r-2?type=reseller");
  });

  // রিসেলারের অনুমতি পাতায় ড্যাশবোর্ড কার্ডের অনুমতি লুকানো থাকে, কারণ রিসেলারের কার্ড তার ফিচার থেকে আসে।
  it("Permission entity form: reseller page hides the dashboard card permissions the API names as hidden", async () => {
    renderForm("r-1", "reseller");

    expect(await screen.findByRole("checkbox", { name: /clients\.create/ })).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: /dashboard-card\./ })).not.toBeInTheDocument();
    const nav = screen.getByRole("navigation", { name: "permission.groups" });
    expect(within(nav).getAllByRole("listitem")).toHaveLength(2);
    // The hidden card the role still holds is not counted: 1 of the 3 listed permissions.
    expect(screen.getByText("1 / 3")).toBeInTheDocument();
  });

  // রিসেলারের নিজস্ব পারমিশন (বাল্ক রিচার্জ) শুধু রিসেলারের পেজে দেখা যায়, কোম্পানির ইউজারের পেজে দেখা যায় না।
  it("Permission entity form: list a reseller's own permission on a reseller's page only, never on a company user's page", async () => {
    const base = useFetch.getMockImplementation();
    useFetch.mockImplementation(async (call: Call) => {
      if (call.url === "/permissions") {
        return {
          success: true,
          data: [{ name: "clients.access" }, { name: "clients.create" }, { name: "clients.bulk-recharge", reseller_only: true }],
        };
      }
      return base?.(call);
    });

    const companyUser = renderForm("u-1", "user");
    expect(await screen.findByRole("checkbox", { name: /clients\.create/ })).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: /clients\.bulk-recharge/ })).not.toBeInTheDocument();
    companyUser.unmount();

    renderForm("r-1", "reseller");
    expect(await screen.findByRole("checkbox", { name: /clients\.bulk-recharge/ })).toBeInTheDocument();
  });
});
