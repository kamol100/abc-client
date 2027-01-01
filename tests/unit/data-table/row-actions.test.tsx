import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Edit, Eye, FileText, MapPin, MessageSquare, Package, Trash2 } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import {
  RowActions,
  RowActionsStyleProvider,
  type RowAction,
  type RowDialogState,
} from "@/components/data-table/row-actions/row-actions";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

/** A dialog that shows whether it is open. */
function ProbeDialog({ open, onOpenChange }: RowDialogState) {
  return (
    <div data-testid="probe-dialog" data-open={String(open)}>
      <button type="button" onClick={() => onOpenChange(false)}>close probe</button>
    </div>
  );
}

const seven: RowAction[] = [
  { key: "view", label: "View", icon: Eye, onSelect: vi.fn() },
  { key: "edit", label: "Edit", icon: Edit, href: "/things/edit/1" },
  { key: "sms", label: "Send SMS", icon: MessageSquare, dialog: (state) => <ProbeDialog {...state} /> },
  { key: "package", label: "Change package", icon: Package },
  { key: "history", label: "Invoice history", icon: FileText },
  { key: "map", label: "Add map", icon: MapPin },
  { key: "delete", label: "Delete", icon: Trash2, danger: true },
];

/** Icons style: the desktop group (icons + overflow menu) and the phone group (one menu). */
function iconGroups() {
  const desktop = screen.getAllByRole("button", { name: "View" })[0].closest(".md\\:flex") as HTMLElement;
  const phone = document.querySelector(".md\\:hidden") as HTMLElement;
  return { desktop, phone };
}

describe("RowActions", () => {
  // মেনু স্টাইলে সারিতে শুধু একটি ⋯ বাটন থাকে এবং মেনু খুললে সব অ্যাকশন দেখায়, Delete সবার শেষে থাকে কি না যাচাই করি।
  it("Row actions - Dropdown style: shows one menu button and lists every action with Delete last", async () => {
    render(<RowActions actions={seven} defaultStyle="dropdown" />);

    expect(screen.getAllByRole("button")).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));

    const items = await screen.findAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "View", "Edit", "Send SMS", "Change package", "Invoice history", "Add map", "Delete",
    ]);
  });

  // আইকন স্টাইলে ডেস্কটপে প্রথম ৫টি অ্যাকশন আইকন বাটন হিসেবে দেখায় এবং বাকিগুলো ⋯ মেনুতে যায় কি না যাচাই করি।
  it("Row actions - Icons style: shows the first five actions as buttons and puts the rest under the menu", async () => {
    render(<RowActions actions={seven} defaultStyle="icons" />);
    const { desktop } = iconGroups();

    expect(desktop).toHaveClass("hidden", "md:flex");
    for (const name of ["View", "Send SMS", "Change package", "Invoice history"]) {
      expect(within(desktop).getByRole("button", { name })).toBeInTheDocument();
    }
    expect(within(desktop).getByRole("link", { name: "Edit" })).toHaveAttribute("href", "/things/edit/1");

    await userEvent.click(within(desktop).getByRole("button", { name: "Open menu" }));
    const items = await screen.findAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual(["Add map", "Delete"]);
  });

  // আইকন স্টাইলে ৫টি বা তার কম অ্যাকশন থাকলে ডেস্কটপে কোনো ⋯ বাটন দেখায় না কি না যাচাই করি।
  it("Row actions - Icons style with five or fewer actions: shows no menu button on desktop", () => {
    render(<RowActions actions={seven.slice(0, 4)} defaultStyle="icons" />);
    const { desktop } = iconGroups();

    expect(within(desktop).queryByRole("button", { name: "Open menu" })).not.toBeInTheDocument();
    expect(within(desktop).getByRole("button", { name: "View" })).toBeInTheDocument();
  });

  // পারমিশন না থাকা বা সারির অবস্থায় লুকানো অ্যাকশন কোনো স্টাইলেই দেখায় না কি না যাচাই করি।
  it("Row actions - Hidden actions: never shows an action without permission or hidden for the row", () => {
    const actions: RowAction[] = [
      { key: "view", label: "View", icon: Eye },
      { key: "edit", label: "Edit", icon: Edit, permitted: false },
      { key: "pay", label: "Pay", icon: MessageSquare, visible: false },
    ];
    render(<RowActions actions={actions} defaultStyle="icons" />);
    const { desktop } = iconGroups();

    expect(within(desktop).getByRole("button", { name: "View" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Pay" })).not.toBeInTheDocument();
  });

  // কোনো অ্যাকশনের পারমিশন না থাকলে সারিতে "-" দেখায় কি না যাচাই করি।
  it("Row actions - No permitted action: shows a dash", () => {
    render(<RowActions actions={[{ key: "edit", label: "Edit", icon: Edit, permitted: false }]} />);

    expect(screen.getByText("-")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  // টেবিলের পেজ সেটিং (provider) কম্পোনেন্টের নিজস্ব ডিফল্ট স্টাইলের উপরে প্রাধান্য পায় কি না যাচাই করি।
  it("Row actions - Page setting: the table's style overrides the component default", () => {
    render(
      <RowActionsStyleProvider value="dropdown">
        <RowActions actions={seven} defaultStyle="icons" />
      </RowActionsStyleProvider>,
    );

    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Open menu" })).toBeInTheDocument();
  });

  // মোবাইলে (md এর নিচে) আইকন স্টাইলেও শুধু একটি ⋯ মেনু দেখায় এবং তাতে সব অ্যাকশন থাকে কি না যাচাই করি।
  it("Row actions - Phone width: the icons style shows one menu with every action below the md breakpoint", async () => {
    render(
      <RowActionsStyleProvider value="icons">
        <RowActions actions={seven} />
      </RowActionsStyleProvider>,
    );
    const { phone } = iconGroups();

    expect(within(phone).getAllByRole("button")).toHaveLength(1);
    await userEvent.click(within(phone).getByRole("button", { name: "Open menu" }));
    const items = await screen.findAllByRole("menuitem");
    expect(items).toHaveLength(seven.length);
  });

  // মেনু স্টাইলে pinned অ্যাকশন ⋯ এর পাশে আইকন হিসেবেও দেখায় (ক্লায়েন্ট লিস্টের View) কি না যাচাই করি।
  it("Row actions - Dropdown style with a pinned action: keeps that action visible next to the menu", () => {
    render(<RowActions actions={seven} defaultStyle="dropdown" pinned={["view"]} />);

    expect(screen.getByRole("button", { name: "Open menu" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "View" })).toBeInTheDocument();
  });

  // অ্যাকশনের ডায়ালগ ক্লিকের আগে মাউন্ট হয় না, ক্লিকের পর বন্ধ অবস্থায় মাউন্ট হয়ে খোলে, আর বন্ধ করলে সরিয়ে ফেলা হয় কি না যাচাই করি।
  it("Row actions - Dialog: is not mounted until clicked, opens after mounting closed, and leaves after closing", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<RowActions actions={seven} defaultStyle="icons" />);
      expect(screen.queryByTestId("probe-dialog")).not.toBeInTheDocument();

      await user.click(within(iconGroups().desktop).getByRole("button", { name: "Send SMS" }));
      await waitFor(() => expect(screen.getByTestId("probe-dialog")).toHaveAttribute("data-open", "true"));

      await user.click(screen.getByRole("button", { name: "close probe" }));
      expect(screen.getByTestId("probe-dialog")).toHaveAttribute("data-open", "false");

      await act(async () => {
        vi.advanceTimersByTime(400);
      });
      expect(screen.queryByTestId("probe-dialog")).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  // keepMounted দেওয়া ডায়ালগ বন্ধ করার পরও পাতায় থেকে যায় (যেমন Pay: বন্ধ হয়ে রসিদ দেখায়), আর অন্য ডায়ালগ খুললে সরে যায় কি না যাচাই করি।
  it("Row actions - Dialog: a kept dialog stays after closing, until the row opens another dialog", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const actions: RowAction[] = [
        { key: "view", label: "View", icon: Eye, onSelect: vi.fn() },
        { key: "pay", label: "Pay", icon: Package, keepMounted: true, dialog: (state) => <ProbeDialog {...state} /> },
        { key: "sms", label: "Send SMS", icon: MessageSquare, dialog: (state) => <div data-testid="other-dialog" data-open={String(state.open)} /> },
      ];
      render(<RowActions actions={actions} defaultStyle="icons" />);

      await user.click(within(iconGroups().desktop).getByRole("button", { name: "Pay" }));
      await waitFor(() => expect(screen.getByTestId("probe-dialog")).toHaveAttribute("data-open", "true"));
      await user.click(screen.getByRole("button", { name: "close probe" }));
      await act(async () => {
        vi.advanceTimersByTime(1000);
      });
      expect(screen.getByTestId("probe-dialog")).toHaveAttribute("data-open", "false");

      await user.click(within(iconGroups().desktop).getByRole("button", { name: "Send SMS" }));
      await waitFor(() => expect(screen.getByTestId("other-dialog")).toHaveAttribute("data-open", "true"));
      expect(screen.queryByTestId("probe-dialog")).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  // ডায়ালগ প্রথমে বন্ধ অবস্থায় মাউন্ট হয়ে তারপর খোলে, যাতে open=false থেকে true পরিবর্তন ডায়ালগ দেখতে পায় কি না যাচাই করি।
  it("Row actions - Dialog: first renders closed, then open, like a dialog that was always mounted", async () => {
    const seen: boolean[] = [];
    const actions: RowAction[] = [{
      key: "probe",
      label: "Probe",
      icon: Eye,
      dialog: ({ open }) => {
        seen.push(open);
        return null;
      },
    }];
    render(<RowActions actions={actions} defaultStyle="icons" />);

    await userEvent.click(screen.getByRole("button", { name: "Probe" }));
    await waitFor(() => expect(seen).toContain(true));
    expect(seen[0]).toBe(false);
  });

  // একটি সাধারণ অ্যাকশনে ক্লিক করলে তার onSelect চলে কি না যাচাই করি।
  it("Row actions - Click: runs the action's handler", async () => {
    const onSelect = vi.fn();
    render(<RowActions actions={[{ key: "view", label: "View", icon: Eye, onSelect }]} defaultStyle="icons" />);

    await userEvent.click(screen.getByRole("button", { name: "View" }));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  // showLabel থাকলে আইকন স্টাইলে বাটনে আইকনের সাথে লেখাও দেখায় (আজকের টেক্সট বাটনের মতো) কি না যাচাই করি।
  it("Row actions - Icons style with showLabel: shows the text next to the icon", () => {
    render(<RowActions actions={[{ key: "retry", label: "Retry", icon: Eye, showLabel: true }]} defaultStyle="icons" />);
    const desktop = document.querySelector(".md\\:flex") as HTMLElement;

    expect(within(desktop).getByRole("button", { name: "Retry" })).toHaveTextContent("Retry");
  });

  // মেনুতে নিষ্ক্রিয় অ্যাকশনের নিচে hint লেখা দেখায় এবং আইটেমটি নিষ্ক্রিয় থাকে কি না যাচাই করি।
  it("Row actions - Dropdown style with a hint: shows the note under a disabled item", async () => {
    render(
      <RowActions
        actions={[{ key: "reboot", label: "Reboot", icon: Eye, disabled: true, hint: "ONU is offline", onSelect: vi.fn() }]}
        defaultStyle="dropdown"
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const item = await screen.findByRole("menuitem");
    expect(item).toHaveTextContent("Reboot");
    expect(item).toHaveTextContent("ONU is offline");
    expect(item).toHaveAttribute("aria-disabled", "true");
  });

  // menuLabel দিলে ⋯ বাটনের অ্যাক্সেসিবল নাম সেটাই হয় (যেমন ONU-র নামসহ মেনু) কি না যাচাই করি।
  it("Row actions - Menu label: names the menu button with the given text", () => {
    render(<RowActions actions={seven} defaultStyle="dropdown" menuLabel="Actions for ONU 7" />);

    expect(screen.getByRole("button", { name: "Actions for ONU 7" })).toBeInTheDocument();
  });

  // keepMenuOpen থাকা আইটেম বেছে নিলে মেনু খোলা থাকে, আর সাধারণ আইটেমে মেনু বন্ধ হয় কি না যাচাই করি।
  it("Row actions - keepMenuOpen: keeps the menu open after that item is picked", async () => {
    const onSelect = vi.fn();
    render(
      <RowActions
        actions={[
          { key: "switch", label: "Switch", icon: Eye, keepMenuOpen: true, onSelect },
          { key: "view", label: "View", icon: Eye, onSelect: vi.fn() },
        ]}
        defaultStyle="dropdown"
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Switch" }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("menuitem", { name: "View" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("menuitem", { name: "View" }));
    await waitFor(() => expect(screen.queryByRole("menuitem")).not.toBeInTheDocument());
  });
});
