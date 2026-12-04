import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ClientSpeedWidget, { CLIENT_SPEED_LIVE_MS, CLIENT_SPEED_REFRESH_MS } from "@/components/clients/client-speed-widget";

const useFetch = vi.hoisted(() => vi.fn());

vi.mock("@/app/actions", () => ({
  useFetch,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

function renderWidget(props: { clientId?: string; url?: string; autoPause?: boolean }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ClientSpeedWidget {...props} />
    </QueryClientProvider>,
  );
}

describe("ClientSpeedWidget", () => {
  beforeEach(() => {
    useFetch.mockReset();
    useFetch.mockResolvedValue({
      success: true,
      data: { upload_speed: "1.20 Mbps", download_speed: "8.50 Mbps" },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «loads the signed-in client speed from the portal endpoint»।
  it("Client speed widget: loads the signed-in client speed from the portal endpoint", async () => {
    renderWidget({ url: "client-dashboard-speed" });

    expect(await screen.findByText("1.20 Mbps")).toBeInTheDocument();
    expect(screen.getByText("8.50 Mbps")).toBeInTheDocument();
    expect(screen.getByLabelText("client.speed.upload")).toBeInTheDocument();
    expect(screen.getByLabelText("client.speed.download")).toBeInTheDocument();
    expect(useFetch).toHaveBeenCalledWith(
      expect.objectContaining({ url: "/client-dashboard-speed" }),
    );
  });

  // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «loads one client from the staff endpoint»।
  it("Client speed widget: loads one client from the staff endpoint", async () => {
    renderWidget({ clientId: "client-uuid" });

    await screen.findByText("1.20 Mbps");
    expect(useFetch).toHaveBeenCalledWith(
      expect.objectContaining({ url: "/clients-speed/client-uuid" }),
    );
  });

  // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows placeholders when the session has no speed»।
  it("Client speed widget: shows placeholders when the session has no speed", async () => {
    useFetch.mockResolvedValue({
      success: true,
      data: { upload_speed: null, download_speed: null },
    });

    renderWidget({ url: "client-dashboard-speed" });

    await waitFor(() => {
      expect(screen.getAllByText("—")).toHaveLength(2);
    });
  });

  // লাইভ স্পিড প্রতি সেকেন্ডে নতুন করে আনা হয় কিনা যাচাই করি।
  it("Client speed widget: reads the speed again every second and shows the new value", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    useFetch
      .mockResolvedValueOnce({ success: true, data: { upload_speed: "1.20 Mbps", download_speed: "8.50 Mbps" } })
      .mockResolvedValue({ success: true, data: { upload_speed: "2.40 Mbps", download_speed: "9.10 Mbps" } });

    renderWidget({ clientId: "client-uuid" });
    expect(await screen.findByText("1.20 Mbps")).toBeInTheDocument();
    expect(CLIENT_SPEED_REFRESH_MS).toBe(1_000);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(CLIENT_SPEED_REFRESH_MS);
    });

    expect(await screen.findByText("2.40 Mbps")).toBeInTheDocument();
    expect(screen.getByText("9.10 Mbps")).toBeInTheDocument();
    expect(useFetch).toHaveBeenCalledTimes(2);
  });

  // ৩০ সেকেন্ড পর লাইভ স্পিড আনা বন্ধ হয়ে রিফ্রেশ বাটন দেখায়, আর বাটনে ক্লিক করলে আবার ৩০ সেকেন্ড চলে কি না যাচাই করি।
  it("Client speed widget: stops reading after 30 seconds, shows a refresh button, and a click reads live for 30 more seconds", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderWidget({ clientId: "client-uuid", autoPause: true });
    await screen.findByText("1.20 Mbps");
    expect(CLIENT_SPEED_LIVE_MS).toBe(30_000);
    expect(screen.getByTestId("client-speed-resume")).toBeDisabled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(CLIENT_SPEED_LIVE_MS);
    });
    expect(screen.getByTestId("client-speed-resume")).toBeEnabled();
    const callsWhenPaused = useFetch.mock.calls.length;
    expect(callsWhenPaused).toBeGreaterThan(20);

    // Paused: ten more seconds ask the router nothing.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    expect(useFetch).toHaveBeenCalledTimes(callsWhenPaused);

    fireEvent.click(screen.getByTestId("client-speed-resume"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    expect(screen.getByTestId("client-speed-resume")).toBeDisabled();
    expect(useFetch.mock.calls.length).toBeGreaterThan(callsWhenPaused + 3);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(CLIENT_SPEED_LIVE_MS);
    });
    expect(screen.getByTestId("client-speed-resume")).toBeEnabled();
  });

  // সময়সীমা না দিলে (ক্লায়েন্ট পোর্টাল) স্পিড থামে না এবং রিফ্রেশ বাটন থাকে না কি না যাচাই করি।
  it("Client speed widget: without a time limit it keeps reading and has no refresh button", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderWidget({ url: "client-dashboard-speed" });
    await screen.findByText("1.20 Mbps");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(CLIENT_SPEED_LIVE_MS + 5_000);
    });

    expect(screen.queryByTestId("client-speed-resume")).toBeNull();
    expect(useFetch.mock.calls.length).toBeGreaterThan(30);
  });
});
