import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect, type ReactNode } from "react";
import { useFormContext } from "react-hook-form";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MikrotikSyncActionButton from "@/components/mikrotik-sync/mikrotik-sync-form";

const mocks = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  closeDialog: vi.fn(),
  toastSuccess: vi.fn(),
  toastWarning: vi.fn(),
}));

vi.mock("react-i18next", () => ({ useTranslation: () => ({
  t: (key: string, values?: Record<string, unknown>) => (values ? `${key}:${JSON.stringify(values)}` : key),
}) }));
vi.mock("react-toastify", () => ({ toast: { success: mocks.toastSuccess, warning: mocks.toastWarning } }));
vi.mock("@/hooks/use-api-mutation", () => ({
  default: () => ({ mutateAsync: mocks.mutateAsync, isPending: false }),
}));
vi.mock("@/components/my-dialog", () => ({
  MyDialog: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  useMyDialogClose: () => mocks.closeDialog,
}));
vi.mock("@/components/select-dropdown", () => ({
  default: function NetworkSelect() {
    const { setValue } = useFormContext();
    useEffect(() => setValue("network_id", 7), [setValue]);
    return <div data-testid="network-select" />;
  },
}));
vi.mock("@/components/label", () => ({ default: () => null }));
vi.mock("@/components/my-button", () => ({
  default: ({ title, onClick, type }: { title?: string; onClick?: () => void; type?: "button" | "submit" }) => (
    <button type={type ?? "button"} onClick={onClick}>{title}</button>
  ),
}));

async function submit(action: "load" | "resolve", buttonKey: string) {
  render(<MikrotikSyncActionButton action={action} />);
  await userEvent.click(screen.getByRole("button", { name: buttonKey }));
}

describe("MikroTik All Sync result", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // All Sync-এ কিছু ক্লায়েন্ট বাদ পড়লে ডায়ালগ খোলা থাকে, সতর্কবার্তা দেখায় এবং বাদ পড়া ক্লায়েন্ট কারণসহ তালিকায় আসে কি না যাচাই করি।
  it("All Sync with skipped clients: keeps the dialog open and lists each skipped client with its reason", async () => {
    mocks.mutateAsync.mockResolvedValueOnce({
      message: "Synced 4 clients, skipped 3.",
      synced: 4,
      skipped_count: 3,
      skipped: [
        { name: "rahim-home", reason: "package_missing", profile: "gold" },
        { name: "karim-office", reason: "not_in_mikrotik", profile: null },
      ],
      next_after_id: null,
    });

    await submit("resolve", "mikrotik_sync.sync.actions.all_sync");

    expect(await screen.findByText('mikrotik_sync.sync.report.summary:{"synced":4,"skipped":3}')).toBeInTheDocument();
    expect(mocks.mutateAsync).toHaveBeenCalledTimes(1);
    expect(mocks.mutateAsync).toHaveBeenCalledWith({ network_id: 7 });
    expect(mocks.closeDialog).not.toHaveBeenCalled();
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(mocks.toastWarning).toHaveBeenCalledWith("mikrotik_sync.messages.all_sync_partial");
    expect(screen.queryByTestId("network-select")).not.toBeInTheDocument();
    expect(screen.getByText("rahim-home")).toBeInTheDocument();
    expect(screen.getByText('mikrotik_sync.sync.report.reasons.package_missing:{"profile":"gold"}')).toBeInTheDocument();
    expect(screen.getByText('mikrotik_sync.sync.report.reasons.not_in_mikrotik:{"profile":""}')).toBeInTheDocument();
    expect(screen.getByText('mikrotik_sync.sync.report.more:{"shown":2,"total":3}')).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "mikrotik_sync.sync.report.close" }));
    expect(mocks.closeDialog).toHaveBeenCalledTimes(1);
  });

  // All Sync-এ কোনো ক্লায়েন্ট বাদ না পড়লে সফল বার্তা দেখিয়ে ডায়ালগ বন্ধ হয় কি না যাচাই করি।
  it("All Sync with no skipped clients: shows the success message and closes the dialog", async () => {
    mocks.mutateAsync.mockResolvedValueOnce({ message: "ok", synced: 5, skipped_count: 0, skipped: [], next_after_id: null });

    await submit("resolve", "mikrotik_sync.sync.actions.all_sync");

    await waitFor(() => expect(mocks.closeDialog).toHaveBeenCalledTimes(1));
    expect(mocks.toastSuccess).toHaveBeenCalledWith("mikrotik_sync.messages.all_sync_success");
    expect(mocks.toastWarning).not.toHaveBeenCalled();
  });

  // বড় নেটওয়ার্কে All Sync পরের ব্যাচের জন্য আগের কার্সর পাঠিয়ে চলতে থাকে এবং সব ব্যাচের মোট ফল একসাথে দেখায় কি না যাচাই করি।
  it("All Sync on a large network: requests every batch with the previous cursor and reports the combined totals", async () => {
    mocks.mutateAsync
      .mockResolvedValueOnce({ synced: 200, skipped_count: 0, skipped: [], next_after_id: 4200 })
      .mockResolvedValueOnce({
        synced: 30,
        skipped_count: 1,
        skipped: [{ name: "salma-shop", reason: "package_unpriced", profile: "silver" }],
        next_after_id: null,
      });

    await submit("resolve", "mikrotik_sync.sync.actions.all_sync");

    expect(await screen.findByText('mikrotik_sync.sync.report.summary:{"synced":230,"skipped":1}')).toBeInTheDocument();
    expect(mocks.mutateAsync).toHaveBeenCalledTimes(2);
    expect(mocks.mutateAsync).toHaveBeenNthCalledWith(1, { network_id: 7 });
    expect(mocks.mutateAsync).toHaveBeenNthCalledWith(2, { network_id: 7, after_id: 4200 });
    expect(screen.getByText("salma-shop")).toBeInTheDocument();
  });

  // কার্সর সামনে না এগোলে All Sync একই ব্যাচ বারবার না চালিয়ে থেমে যায় কি না যাচাই করি।
  it("All Sync with a cursor that does not advance: stops instead of repeating the same batch", async () => {
    mocks.mutateAsync.mockResolvedValue({ synced: 1, skipped_count: 0, skipped: [], next_after_id: 50 });

    await submit("resolve", "mikrotik_sync.sync.actions.all_sync");

    await waitFor(() => expect(mocks.closeDialog).toHaveBeenCalledTimes(1));
    expect(mocks.mutateAsync).toHaveBeenCalledTimes(2);
  });

  // মাঝপথে কোনো ব্যাচ ব্যর্থ হলে আগের ব্যাচে যা সিঙ্ক হয়েছে তা রিপোর্টে থাকে এবং সফল বার্তা দেখায় না কি না যাচাই করি।
  it("All Sync failing on a later batch: still reports what the earlier batches synced", async () => {
    mocks.mutateAsync
      .mockResolvedValueOnce({ synced: 200, skipped_count: 0, skipped: [], next_after_id: 900 })
      .mockRejectedValueOnce({ success: false });

    await submit("resolve", "mikrotik_sync.sync.actions.all_sync");

    expect(await screen.findByText('mikrotik_sync.sync.report.summary:{"synced":200,"skipped":0}')).toBeInTheDocument();
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(mocks.closeDialog).not.toHaveBeenCalled();
  });

  // MikroTik Import সফল হলে রিপোর্ট ছাড়াই সফল বার্তা দেখিয়ে ডায়ালগ বন্ধ হয় কি না যাচাই করি।
  it("MikroTik Import success: shows the success message and closes the dialog without a report", async () => {
    mocks.mutateAsync.mockResolvedValueOnce({ message: "ok" });

    await submit("load", "mikrotik_sync.sync.actions.load");

    await waitFor(() => expect(mocks.closeDialog).toHaveBeenCalledTimes(1));
    expect(mocks.toastSuccess).toHaveBeenCalledWith("mikrotik_sync.messages.load_success");
    expect(screen.getByTestId("network-select")).toBeInTheDocument();
  });
});
