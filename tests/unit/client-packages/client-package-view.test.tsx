import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import ClientPackageView from "@/components/client-packages/client-package-view";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/context/app-provider", () => ({
  usePermissions: () => ({ hasPermission: () => true }),
  useProfile: () => ({ profile: { reseller: null } }),
}));
vi.mock("@/hooks/use-api-query", () => ({
  default: () => ({
    isLoading: false,
    data: { data: { id: 7, name: "Home 10", active_clients: 0, inactive_clients: 0 } },
  }),
}));
vi.mock("@/components/delete-modal", () => ({
  DeleteModal: ({ redirectTo, children }: { redirectTo?: string; children?: ReactNode }) => (
    <div data-testid="delete-modal" data-redirect={redirectTo}>{children}</div>
  ),
}));
vi.mock("@/components/my-button", () => ({
  default: ({ title, url }: { title?: string; url?: string }) => (
    <a href={url}>{title}</a>
  ),
}));

describe("ClientPackageView", () => {
  // ক্লায়েন্ট প্যাকেজ ভিউ থেকে Back ও Delete করলে ক্লায়েন্ট প্যাকেজ তালিকায় ফেরে কি না যাচাই করি।
  it("Client package view: back and delete return to the client package list", () => {
    render(<ClientPackageView packageId="7" />);

    expect(screen.getByText("package.back_to_list").getAttribute("href")).toBe("/client-packages");
    expect(screen.getByTestId("delete-modal").getAttribute("data-redirect")).toBe("/client-packages");
  });
});
