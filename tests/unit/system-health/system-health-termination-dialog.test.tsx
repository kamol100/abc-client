import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useFormContext } from "react-hook-form";
import SystemHealthTerminationDialog from "@/components/system-health/system-health-termination-dialog";

const mutateAsync = vi.fn();

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));
vi.mock("@/hooks/use-api-mutation", () => ({
  default: () => ({ mutateAsync, isPending: false }),
}));
// A plain input stands in for the calendar. Like the calendar, it stores a Date, so the test
// proves the dialog sends Y-m-d.
vi.mock("@/components/form/DatePicker", () => ({
  default: ({ name, rules }: { name: string; rules?: object }) => {
    const { register } = useFormContext();
    return <input aria-label="termination date" {...register(name, { ...rules, setValueAs: (value: string) => (value ? new Date(`${value}T00:00:00`) : "") })} />;
  },
}));
vi.mock("@/components/ui/switch", () => ({
  Switch: ({ checked, onCheckedChange, ...props }: { checked: boolean; onCheckedChange: (next: boolean) => void }) => (
    <button type="button" aria-pressed={checked} onClick={() => onCheckedChange(!checked)} {...props} />
  ),
}));
vi.mock("@/components/my-dialog", () => ({
  MyDialog: ({ children, onConfirm }: { children: React.ReactNode; onConfirm: () => Promise<void> }) => (
    <div>
      {children}
      <button type="button" onClick={() => void onConfirm().catch(() => undefined)}>
        save
      </button>
    </div>
  ),
}));

describe("System health termination dialog", () => {
  beforeEach(() => mutateAsync.mockReset());

  // তারিখ না দিলে সংরক্ষণ হয় না, আর তারিখ দিলে ডিফল্ট নিষ্ক্রিয় অবস্থা (status 0) সহ পাঠানো হয় কি না যাচাই করি।
  it("Set termination date: needs a date, then saves it with the default Inactive status", async () => {
    render(<SystemHealthTerminationDialog client={{ uuid: "u-1", name: "Rahim" }} onClose={vi.fn()} onReport={vi.fn()} />);

    expect(screen.getByText("system_health.termination.inactive")).toBeInTheDocument();
    fireEvent.click(screen.getByText("save"));
    await waitFor(() => expect(screen.getByText("save")).toBeInTheDocument());
    expect(mutateAsync).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("termination date"), { target: { value: "2027-01-15" } });
    fireEvent.click(screen.getByText("save"));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith({ termination_date: "2027-01-15", status: 0 }));
  });

  // সুইচ চালু করলে ক্লায়েন্ট সক্রিয় (status 1) হিসেবে পাঠানো হয় কি না যাচাই করি।
  it("Set termination date - switched to Active: saves the client as active", async () => {
    render(<SystemHealthTerminationDialog client={{ uuid: "u-1", name: "Rahim" }} onClose={vi.fn()} onReport={vi.fn()} />);

    fireEvent.change(screen.getByLabelText("termination date"), { target: { value: "2027-01-15" } });
    fireEvent.click(screen.getByTestId("health-termination-status"));
    expect(screen.getByText("system_health.termination.active")).toBeInTheDocument();
    fireEvent.click(screen.getByText("save"));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith({ termination_date: "2027-01-15", status: 1 }));
  });
});
