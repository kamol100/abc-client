import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { getTelegramColumns } from "@/components/telegram/telegram-column";
import type { TelegramRow } from "@/components/telegram/telegram-type";
import en from "@/public/lang/en.json";
import bn from "@/public/lang/bn.json";

const mutate = vi.fn();
const mutationOptions = vi.fn();
let pending = false;
let granted: string[] = [];

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));
vi.mock("@/hooks/use-api-mutation", () => ({
  default: (options: unknown) => {
    mutationOptions(options);
    return { mutate, isPending: pending };
  },
}));
vi.mock("@/context/app-provider", () => ({
  usePermissions: () => ({ hasPermission: (name: string) => granted.includes(name) }),
}));
vi.mock("@/components/telegram/telegram-form", () => ({ default: () => null }));
vi.mock("@/components/ui/tooltip", () => ({
  TooltipProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
  Tooltip: ({ children }: { children: ReactNode }) => <>{children}</>,
  TooltipTrigger: ({ children }: { children: ReactNode }) => <>{children}</>,
  TooltipContent: () => null,
}));

const row: TelegramRow = { id: "tg-1", name: "Desk", telegram_channel_id: "-100555", status: "inactive" };

function renderActions() {
  const column = getTelegramColumns().find((item) => item.id === "actions");
  const Cell = column?.cell as (props: { row: { original: TelegramRow } }) => ReactNode;
  return render(<>{Cell({ row: { original: row } })}</>);
}

describe("Telegram row Test action", () => {
  beforeEach(() => {
    mutate.mockClear();
    mutationOptions.mockClear();
    pending = false;
    granted = ["telegram.test", "telegram.edit", "telegram.delete"];
  });

  // টেস্ট বাটনটি এডিট বাটনের আগে থাকে এবং চাপলে এই চ্যানেলের টেস্ট অনুরোধ যায়, উত্তর টোস্টে দেখায় কি না যাচাই করি।
  it("Test button: sits before Edit and sends this channel's test, answering with a toast", () => {
    renderActions();

    const buttons = screen.getAllByRole("button").map((button) => button.getAttribute("aria-label"));
    expect(buttons.indexOf("telegram.check.button")).toBeGreaterThanOrEqual(0);
    expect(buttons.indexOf("telegram.check.button")).toBeLessThan(buttons.indexOf("telegram.edit_title"));

    fireEvent.click(screen.getByRole("button", { name: "telegram.check.button" }));
    expect(mutate).toHaveBeenCalledTimes(1);
    expect(mutationOptions).toHaveBeenCalledWith(
      expect.objectContaining({ url: "/telegram/tg-1/test", successMessage: "telegram.check.ok" }),
    );
  });

  // টেস্ট করার অনুমতি না থাকলে টেস্ট বাটন দেখায় না কি না যাচাই করি।
  it("Test button: hidden without the test permission", () => {
    granted = ["telegram.edit"];
    renderActions();

    expect(screen.queryByRole("button", { name: "telegram.check.button" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "telegram.edit_title" })).toBeInTheDocument();
  });

  // টেস্ট চলার সময় বাটন আবার চাপলে দ্বিতীয় অনুরোধ যায় না কি না যাচাই করি।
  it("Test button: a second click while the test runs sends nothing", () => {
    pending = true;
    renderActions();

    fireEvent.click(screen.getByRole("button", { name: "telegram.check.button" }));
    expect(mutate).not.toHaveBeenCalled();
  });

  // API যে প্রতিটি কারণ পাঠায় তার ইংরেজি ও বাংলা লেখা আছে এবং প্রতিটি "সঠিক নয়" বলে কি না যাচাই করি।
  it("Check messages: every reason the API names has English and Bengali text", () => {
    const reasons = ["no_token", "bad_token", "chat_not_found", "not_admin", "cannot_post", "unreachable", "failed"];
    for (const lang of [en, bn]) {
      const errors = lang.telegram.check.errors as Record<string, string>;
      for (const reason of reasons) expect(errors[reason], reason).toBeTruthy();
      expect(lang.telegram.check.ok).toBeTruthy();
      expect(lang.telegram.check.button).toBeTruthy();
    }
    for (const reason of ["no_token", "bad_token", "chat_not_found", "not_admin", "cannot_post"]) {
      expect((en.telegram.check.errors as Record<string, string>)[reason]).toMatch(/configuration is not correct/);
    }
  });

  // স্ট্যাটাস কলামে সক্রিয় ও নিষ্ক্রিয় অবস্থা আইকনসহ ব্যাজ হিসেবে দেখায় কি না যাচাই করি।
  it("Status column: shows Active and Inactive as badges with an icon", () => {
    const column = getTelegramColumns().find((item) => "accessorKey" in item && item.accessorKey === "status");
    const Cell = column?.cell as (props: { row: { original: TelegramRow } }) => ReactNode;

    for (const status of ["active", "inactive"] as const) {
      const { unmount } = render(<>{Cell({ row: { original: { ...row, status } } })}</>);
      const badge = screen.getByTestId(`telegram-status-${status}`);
      expect(badge).toHaveTextContent(`telegram.status.options.${status}`);
      expect(badge.querySelector("svg")).not.toBeNull();
      expect(badge.className).toContain(status === "active" ? "theme-badge-success" : "theme-badge-muted");
      unmount();
    }
  });
});
