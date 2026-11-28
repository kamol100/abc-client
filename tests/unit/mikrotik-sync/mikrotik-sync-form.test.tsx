import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MikrotikSyncActionButton from "@/components/mikrotik-sync/mikrotik-sync-form";

const mocks = vi.hoisted(() => ({
  onSuccess: (_data: unknown) => {},
  closeDialog: vi.fn(),
  toastSuccess: vi.fn(),
  toastWarning: vi.fn(),
}));

vi.mock("react-i18next", () => ({ useTranslation: () => ({
  t: (key: string, values?: Record<string, unknown>) => (values ? `${key}:${JSON.stringify(values)}` : key),
}) }));
vi.mock("react-toastify", () => ({ toast: { success: mocks.toastSuccess, warning: mocks.toastWarning } }));
vi.mock("@/hooks/use-api-mutation", () => ({
  default: (options: { onSuccess: (data: unknown) => void }) => {
    mocks.onSuccess = options.onSuccess;
    return { mutate: vi.fn(), isPending: false };
  },
}));
vi.mock("@/components/my-dialog", () => ({
  MyDialog: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  useMyDialogClose: () => mocks.closeDialog,
}));
vi.mock("@/components/select-dropdown", () => ({ default: () => <div data-testid="network-select" /> }));
vi.mock("@/components/label", () => ({ default: () => null }));
vi.mock("@/components/my-button", () => ({
  default: ({ title, onClick }: { title?: string; onClick?: () => void }) => (
    <button type="button" onClick={onClick}>{title}</button>
  ),
}));

describe("MikroTik All Sync result", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // All Sync-এ কিছু ক্লায়েন্ট বাদ পড়লে ডায়ালগ খোলা থাকে, সতর্কবার্তা দেখায় এবং বাদ পড়া ক্লায়েন্ট কারণসহ তালিকায় আসে কি না যাচাই করি।
  it("All Sync with skipped clients: keeps the dialog open and lists each skipped client with its reason", async () => {
    render(<MikrotikSyncActionButton action="resolve" />);

    act(() => mocks.onSuccess({
      message: "Synced 4 clients, skipped 3.",
      synced: 4,
      skipped_count: 3,
      skipped: [
        { name: "rahim-home", reason: "package_missing", profile: "gold" },
        { name: "karim-office", reason: "not_in_mikrotik", profile: null },
      ],
    }));

    expect(mocks.closeDialog).not.toHaveBeenCalled();
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(mocks.toastWarning).toHaveBeenCalledWith("mikrotik_sync.messages.all_sync_partial");
    expect(screen.queryByTestId("network-select")).not.toBeInTheDocument();
    expect(screen.getByText('mikrotik_sync.sync.report.summary:{"synced":4,"skipped":3}')).toBeInTheDocument();
    expect(screen.getByText("rahim-home")).toBeInTheDocument();
    expect(screen.getByText('mikrotik_sync.sync.report.reasons.package_missing:{"profile":"gold"}')).toBeInTheDocument();
    expect(screen.getByText('mikrotik_sync.sync.report.reasons.not_in_mikrotik:{"profile":""}')).toBeInTheDocument();
    expect(screen.getByText('mikrotik_sync.sync.report.more:{"shown":2,"total":3}')).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "mikrotik_sync.sync.report.close" }));
    expect(mocks.closeDialog).toHaveBeenCalledTimes(1);
  });

  // All Sync-এ কোনো ক্লায়েন্ট বাদ না পড়লে সফল বার্তা দেখিয়ে ডায়ালগ বন্ধ হয় কি না যাচাই করি।
  it("All Sync with no skipped clients: shows the success message and closes the dialog", () => {
    render(<MikrotikSyncActionButton action="resolve" />);

    act(() => mocks.onSuccess({ message: "ok", synced: 5, skipped_count: 0, skipped: [] }));

    expect(mocks.toastSuccess).toHaveBeenCalledWith("mikrotik_sync.messages.all_sync_success");
    expect(mocks.toastWarning).not.toHaveBeenCalled();
    expect(mocks.closeDialog).toHaveBeenCalledTimes(1);
  });

  // MikroTik Import সফল হলে রিপোর্ট ছাড়াই সফল বার্তা দেখিয়ে ডায়ালগ বন্ধ হয় কি না যাচাই করি।
  it("MikroTik Import success: shows the success message and closes the dialog without a report", () => {
    render(<MikrotikSyncActionButton action="load" />);

    act(() => mocks.onSuccess({ message: "ok" }));

    expect(mocks.toastSuccess).toHaveBeenCalledWith("mikrotik_sync.messages.load_success");
    expect(mocks.closeDialog).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("network-select")).toBeInTheDocument();
  });
});
