import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MikrotikSyncBulkDialog from "@/components/mikrotik-sync/mikrotik-sync-bulk-dialog";

const mocks = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  closeDialog: vi.fn(),
  onImported: vi.fn(),
  toastSuccess: vi.fn(),
  toastWarning: vi.fn(),
  toastError: vi.fn(),
  formValues: { import_scope: "selected", import_as: "own", reseller_id: null } as Record<string, unknown>,
}));

vi.mock("react-i18next", () => ({ useTranslation: () => ({
  t: (key: string, values?: Record<string, unknown>) => (values ? `${key}:${JSON.stringify(values)}` : key),
}) }));
vi.mock("react-toastify", () => ({
  toast: { success: mocks.toastSuccess, warning: mocks.toastWarning, error: mocks.toastError },
}));
vi.mock("@/hooks/use-api-mutation", () => ({
  default: () => ({ mutateAsync: mocks.mutateAsync, isPending: false }),
}));
// Only the error text is replaced: the dialog uses the real date helpers.
vi.mock("@/lib/helper/helper", async (original) => ({
  ...(await original<typeof import("@/lib/helper/helper")>()),
  apiErrorText: () => "request failed",
}));
vi.mock("@/components/my-dialog", () => ({
  MyDialog: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  useMyDialogClose: () => mocks.closeDialog,
}));
vi.mock("@/components/my-button", () => ({
  default: ({ title, onClick }: { title?: string; onClick?: () => void }) => (
    <button type="button" onClick={onClick}>{title}</button>
  ),
}));
// Stands in for the real form: on submit it saves through `onSubmit`, then closes; a failed save keeps it open.
vi.mock("@/components/form-wrapper/form-builder", () => ({
  default: ({
    onSubmit,
    onClose,
    transformPayload,
  }: {
    onSubmit: (payload: Record<string, unknown>) => Promise<unknown>;
    onClose: () => void;
    transformPayload: (values: Record<string, unknown>) => Record<string, unknown>;
  }) => (
    <button
      type="button"
      data-testid="bulk-form"
      onClick={() => {
        void onSubmit(transformPayload(mocks.formValues)).then(onClose, () => undefined);
      }}
    >
      submit
    </button>
  ),
}));

async function submitBulkImport() {
  render(
    <MikrotikSyncBulkDialog
      trigger={<span />}
      importIds={["uuid-1", "uuid-2"]}
      unimportedCount={9}
      onImported={mocks.onImported}
    />,
  );
  await userEvent.click(screen.getByTestId("bulk-form"));
}

const SELECTED_PAYLOAD = { import_id: ["uuid-1", "uuid-2"], all_import: false, reseller_id: null, termination_date: null };

describe("MikroTik Bulk Import result", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.formValues = { import_scope: "selected", import_as: "own", reseller_id: null };
  });

  // কোনো ক্লায়েন্ট বাদ না পড়লে বাল্ক ইমপোর্ট সফল বার্তা দেখিয়ে ডায়ালগ বন্ধ করে এবং নির্বাচন মুছে দেয় কি না যাচাই করি।
  it("Bulk Import with no skipped clients: shows the success message, clears the selection and closes the dialog", async () => {
    mocks.mutateAsync.mockResolvedValueOnce({ imported: 2, skipped_count: 0, skipped: [], next_after_id: null });

    await submitBulkImport();

    await waitFor(() => expect(mocks.closeDialog).toHaveBeenCalledTimes(1));
    expect(mocks.mutateAsync).toHaveBeenCalledTimes(1);
    expect(mocks.mutateAsync).toHaveBeenCalledWith(SELECTED_PAYLOAD);
    expect(mocks.onImported).toHaveBeenCalledTimes(1);
    expect(mocks.toastSuccess).toHaveBeenCalledWith("mikrotik_sync.messages.bulk_import_success");
    expect(mocks.toastWarning).not.toHaveBeenCalled();
  });

  // কিছু ক্লায়েন্ট বাদ পড়লে ডায়ালগ খোলা থাকে এবং বাদ পড়া ক্লায়েন্ট কারণসহ তালিকায় আসে কি না যাচাই করি।
  it("Bulk Import with skipped clients: keeps the dialog open and lists each skipped client with its reason", async () => {
    mocks.mutateAsync.mockResolvedValueOnce({
      imported: 1,
      skipped_count: 2,
      skipped: [
        { name: "rahim-home", reason: "package_unpriced", profile: "gold" },
        { name: "karim-office", reason: "already_exists", profile: "silver" },
      ],
      next_after_id: null,
    });

    await submitBulkImport();

    expect(await screen.findByText('mikrotik_sync.bulk.report.summary:{"synced":1,"skipped":2}')).toBeInTheDocument();
    expect(mocks.closeDialog).not.toHaveBeenCalled();
    expect(mocks.onImported).not.toHaveBeenCalled();
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(mocks.toastWarning).toHaveBeenCalledWith("mikrotik_sync.messages.bulk_import_partial");
    expect(screen.queryByTestId("bulk-form")).not.toBeInTheDocument();
    expect(screen.getByText("rahim-home")).toBeInTheDocument();
    expect(screen.getByText('mikrotik_sync.bulk.report.reasons.package_unpriced:{"profile":"gold"}')).toBeInTheDocument();
    expect(screen.getByText('mikrotik_sync.bulk.report.reasons.already_exists:{"profile":"silver"}')).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "mikrotik_sync.bulk.report.close" }));
    expect(mocks.closeDialog).toHaveBeenCalledTimes(1);
    expect(mocks.onImported).toHaveBeenCalledTimes(1);
  });

  // পুরো কোম্পানির বড় ইমপোর্টে পরের ব্যাচের জন্য আগের কার্সর পাঠানো হয় এবং সব ব্যাচের মোট ফল দেখায় কি না যাচাই করি।
  it("Bulk Import of a whole company as a reseller: requests every batch with the previous cursor and reports the combined totals", async () => {
    mocks.formValues = {
      import_scope: "company",
      import_as: "reseller",
      reseller_id: 5,
      termination_date: new Date(2026, 11, 20),
    };
    mocks.mutateAsync
      .mockResolvedValueOnce({ imported: 200, skipped_count: 0, skipped: [], next_after_id: 900 })
      .mockResolvedValueOnce({
        imported: 40,
        skipped_count: 1,
        skipped: [{ name: "salma-shop", reason: "not_in_mikrotik", profile: null }],
        next_after_id: null,
      });

    await submitBulkImport();

    expect(await screen.findByText('mikrotik_sync.bulk.report.summary:{"synced":240,"skipped":1}')).toBeInTheDocument();
    const payload = { import_id: [], all_import: true, reseller_id: 5, termination_date: "2026-12-20" };
    expect(mocks.mutateAsync).toHaveBeenCalledTimes(2);
    expect(mocks.mutateAsync).toHaveBeenNthCalledWith(1, payload);
    expect(mocks.mutateAsync).toHaveBeenNthCalledWith(2, { ...payload, after_id: 900 });
    expect(screen.getByText("salma-shop")).toBeInTheDocument();
  });

  // রিসেলারের জন্য ইমপোর্টে টার্মিনেশন তারিখ খালি রাখলে কোনো তারিখ পাঠানো হয় না কি না যাচাই করি।
  it("Bulk Import as a reseller with the termination date cleared: sends no termination date", async () => {
    mocks.formValues = { import_scope: "selected", import_as: "reseller", reseller_id: 5, termination_date: null };
    mocks.mutateAsync.mockResolvedValueOnce({ imported: 2, skipped_count: 0, skipped: [], next_after_id: null });

    await submitBulkImport();

    await waitFor(() => expect(mocks.closeDialog).toHaveBeenCalledTimes(1));
    expect(mocks.mutateAsync).toHaveBeenCalledWith({ ...SELECTED_PAYLOAD, reseller_id: 5, termination_date: null });
  });

  // নিজের ক্লায়েন্ট হিসেবে ইমপোর্টে টার্মিনেশন তারিখ পাঠানো হয় না কি না যাচাই করি।
  it("Bulk Import as own clients: never sends a termination date", async () => {
    mocks.formValues = { import_scope: "selected", import_as: "own", reseller_id: null, termination_date: new Date(2026, 11, 20) };
    mocks.mutateAsync.mockResolvedValueOnce({ imported: 2, skipped_count: 0, skipped: [], next_after_id: null });

    await submitBulkImport();

    await waitFor(() => expect(mocks.closeDialog).toHaveBeenCalledTimes(1));
    expect(mocks.mutateAsync).toHaveBeenCalledWith(SELECTED_PAYLOAD);
  });

  // কার্সর সামনে না এগোলে একই ব্যাচ বারবার অনুরোধ না করে ইমপোর্ট থেমে যায় কি না যাচাই করি।
  it("Bulk Import with a cursor that does not move forward: stops instead of requesting the same batch again", async () => {
    mocks.mutateAsync
      .mockResolvedValueOnce({ imported: 200, skipped_count: 0, skipped: [], next_after_id: 900 })
      .mockResolvedValue({ imported: 0, skipped_count: 0, skipped: [], next_after_id: 900 });

    await submitBulkImport();

    await waitFor(() => expect(mocks.closeDialog).toHaveBeenCalledTimes(1));
    expect(mocks.mutateAsync).toHaveBeenCalledTimes(2);
  });

  // প্রথম অনুরোধই ব্যর্থ হলে ফর্ম খোলা থাকে, কোনো রিপোর্ট বা সফল বার্তা দেখায় না কি না যাচাই করি।
  it("Bulk Import that fails on the first request: keeps the form open and shows no report", async () => {
    mocks.mutateAsync.mockRejectedValueOnce({ success: false });

    await submitBulkImport();

    await waitFor(() => expect(mocks.mutateAsync).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId("bulk-form")).toBeInTheDocument();
    expect(mocks.closeDialog).not.toHaveBeenCalled();
    expect(mocks.onImported).not.toHaveBeenCalled();
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  // পরের কোনো ব্যাচ ব্যর্থ হলে ত্রুটি দেখিয়ে আগে ইমপোর্ট হওয়া ক্লায়েন্টের হিসাব রিপোর্টে থাকে কি না যাচাই করি।
  it("Bulk Import that fails on a later batch: shows the error and still reports what was imported before it", async () => {
    mocks.mutateAsync
      .mockResolvedValueOnce({ imported: 200, skipped_count: 0, skipped: [], next_after_id: 900 })
      .mockRejectedValueOnce({ success: false });

    await submitBulkImport();

    expect(await screen.findByText('mikrotik_sync.bulk.report.summary:{"synced":200,"skipped":0}')).toBeInTheDocument();
    expect(mocks.toastError).toHaveBeenCalledWith("request failed");
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(mocks.toastWarning).not.toHaveBeenCalled();
    expect(mocks.closeDialog).not.toHaveBeenCalled();
  });
});
