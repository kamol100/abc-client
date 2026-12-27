import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@radix-ui/react-tooltip";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyNoticeAction, NoticeFeedProvider, type NoticeAction } from "@/components/notices/notice-feed-provider";
import { NOTICES_QUERY_KEY } from "@/components/notices/notice-feed-provider";
import { forgetNoticePopups } from "@/lib/notices/popup-memory";
import { NoticeHost } from "@/components/notices/notice-host";
import { NoticeBoardCard } from "@/components/notices/notice-board-card";
import { NoticeHeaderButton } from "@/components/notices/notice-header-button";
import type { NoticeAudienceKind, NoticeFeed } from "@/components/notices/notice-types";
import { noticeFeed, noticeItem } from "./notice-fixtures";

const mocks = vi.hoisted(() => ({
  useFetch: vi.fn(),
  apiGet: vi.fn(),
  pathname: "/dashboard",
  reducedMotion: false,
  /** What the fake API holds; actions change it the way the real one does. */
  server: null as NoticeFeed | null,
}));

vi.mock("@/app/actions", () => ({ useFetch: mocks.useFetch }));
vi.mock("@/lib/api/api-get", () => ({ apiGet: mocks.apiGet }));
vi.mock("next/navigation", () => ({ usePathname: () => mocks.pathname }));
vi.mock("framer-motion", () => ({ useReducedMotion: () => mocks.reducedMotion }));
vi.mock("react-toastify", () => ({ toast: { error: vi.fn() } }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, unknown>) =>
      key === "notices.dialog.title" ? String(values?.title ?? "") : values ? `${key}|${JSON.stringify(values)}` : key,
    i18n: { language: "en", changeLanguage: vi.fn() },
  }),
}));

function renderHost(feed: NoticeFeed, audience: NoticeAudienceKind = "staff", extra?: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  mocks.server = feed;

  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <NoticeFeedProvider audience={audience} initialFeed={feed}>
          <NoticeHeaderButton />
          <NoticeHost>
            <div data-testid="page">page</div>
            {extra}
          </NoticeHost>
        </NoticeFeedProvider>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

function postedTo(url: string) {
  return mocks.useFetch.mock.calls.filter(([call]) => call.url === url).map(([call]) => call.data);
}

describe("NoticeHost", () => {
  beforeEach(() => {
    mocks.useFetch.mockReset();
    mocks.useFetch.mockImplementation(async ({ url, data }: { url: string; data?: { key?: string } }) => {
      const action = url.split("/").pop() as NoticeAction;
      if (mocks.server && data?.key) mocks.server = applyNoticeAction(mocks.server, data.key, action);
      return { success: true, data: {} };
    });
    mocks.apiGet.mockReset();
    mocks.apiGet.mockImplementation(async () => ({ success: true, data: mocks.server }));
    mocks.pathname = "/dashboard";
    mocks.reducedMotion = false;
    window.sessionStorage.clear();
  });

  // সার্ভার থেকে আসা ফিডে ব্যানার প্রথম রেন্ডারেই থাকে (পরে এসে পাতা ঠেলে দেয় না) কিনা যাচাই করি।
  it("Notice banners: are in the first render from the feed loaded with the page", () => {
    renderHost(noticeFeed([noticeItem({ show_banner: true })]));

    const banner = screen.getByRole("status");
    expect(banner).toHaveTextContent("Maintenance tonight");
    expect(banner).toHaveClass("h-10");
  });

  // ব্যানার সরালে সঙ্গে সঙ্গে লুকায় আর API তে সেই নোটিশের কী পাঠায় কিনা যাচাই করি।
  it("Notice banners: hide at once on dismiss and send the notice key", async () => {
    renderHost(noticeFeed([noticeItem({ key: "n:x", show_banner: true })]));

    await userEvent.click(screen.getByRole("button", { name: "notices.actions.dismiss" }));

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    await waitFor(() => expect(postedTo("/notice-feed/dismiss")).toEqual([{ key: "n:x" }]));
  });

  // সরানো যায় না বা নিশ্চিত করতে হবে এমন নোটিশে সরানোর বোতাম থাকে না কিনা যাচাই করি।
  it("Notice banners: offer no dismiss button on a fixed or must-acknowledge notice", () => {
    renderHost(
      noticeFeed([
        noticeItem({ key: "n:a", show_banner: true, dismissible: false }),
        noticeItem({ key: "n:b", show_banner: true, requires_ack: true, needs_ack: true }),
      ]),
    );

    expect(screen.getAllByRole("status")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "notices.actions.dismiss" })).not.toBeInTheDocument();
  });

  // "লম্বা লেখা স্ক্রল" চালু আর লেখা জায়গার চেয়ে বড় হলেই শুধু লেখা চলে, কমানো গতির ডিভাইসে চলে না কিনা যাচাই করি।
  it("Notice banners: scroll long text only when asked and when the device allows motion", () => {
    const widths = vi
      .spyOn(HTMLElement.prototype, "scrollWidth", "get")
      .mockReturnValue(2000);
    const room = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(300);

    const scrolling = renderHost(noticeFeed([noticeItem({ show_banner: true, scroll_long_text: true })]));
    expect(screen.getByTestId("notice-marquee-track")).toBeInTheDocument();
    scrolling.unmount();

    const still = renderHost(noticeFeed([noticeItem({ show_banner: true, scroll_long_text: false })]));
    expect(screen.queryByTestId("notice-marquee-track")).not.toBeInTheDocument();
    still.unmount();

    mocks.reducedMotion = true;
    renderHost(noticeFeed([noticeItem({ show_banner: true, scroll_long_text: true })]));
    expect(screen.queryByTestId("notice-marquee-track")).not.toBeInTheDocument();

    widths.mockRestore();
    room.mockRestore();
  });

  // পপআপ নিজে থেকে একবার খোলে, "দেখানো হয়েছে" পাঠায়, আর বন্ধ করলে আবার খোলে না কিনা যাচাই করি।
  it("Notice popup: opens by itself once, reports it, and stays closed after closing", async () => {
    renderHost(noticeFeed([noticeItem({ key: "n:p", show_popup: true, popup_due: true, popup_frequency: "every_login" })]));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Maintenance tonight")).toBeInTheDocument();
    await waitFor(() => expect(postedTo("/notice-feed/popup-shown")).toEqual([{ key: "n:p" }]));

    await userEvent.click(within(dialog).getByRole("button", { name: "notices.actions.close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(postedTo("/notice-feed/popup-shown")).toHaveLength(1);
  });

  // একই ট্যাবে পাতা আবার লোড হলে একই পপআপ আবার খোলে না, আর সাইন-আউটের পর আবার খোলে কিনা যাচাই করি।
  it("Notice popup: does not open again after a reload in the same tab, and does after sign-out", async () => {
    const feed = noticeFeed([noticeItem({ key: "n:p", show_popup: true, popup_due: true, popup_frequency: "every_login" })]);
    const first = renderHost(feed);
    await screen.findByRole("dialog");
    await waitFor(() => expect(postedTo("/notice-feed/popup-shown")).toHaveLength(1));
    first.unmount();

    // A reload: the server still says the popup is due.
    const second = renderHost(feed);
    await screen.findByTestId("page");
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(postedTo("/notice-feed/popup-shown")).toHaveLength(1);
    second.unmount();

    forgetNoticePopups();
    renderHost(feed);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  // পাতা খোলা থাকা অবস্থায় নতুন ব্যানার এলে তা পাতাকে নিচে ঠেলে দেয় না, পরের পাতায় গেলে দেখায় কিনা যাচাই করি।
  it("Notice banners: a banner that arrives while a page is open waits for the next page", async () => {
    const first = noticeFeed([noticeItem({ key: "n:a", show_banner: true })]);
    const later = noticeFeed([noticeItem({ key: "n:a", show_banner: true }), noticeItem({ key: "n:b", show_banner: true })]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const tree = () => (
      <QueryClientProvider client={client}>
        <TooltipProvider>
          <NoticeFeedProvider audience="staff" initialFeed={first}>
            <NoticeHost>
              <div data-testid="page">page</div>
            </NoticeHost>
          </NoticeFeedProvider>
        </TooltipProvider>
      </QueryClientProvider>
    );
    mocks.server = first;
    const view = render(tree());
    expect(screen.getAllByRole("status")).toHaveLength(1);

    // The feed is asked again while the page is open, and now has a second banner.
    mocks.server = later;
    await client.invalidateQueries({ queryKey: [NOTICES_QUERY_KEY] });
    await waitFor(() => expect(mocks.apiGet).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getAllByRole("status")).toHaveLength(1);

    mocks.pathname = "/clients";
    view.rerender(tree());
    await waitFor(() => expect(screen.getAllByRole("status")).toHaveLength(2));
  });

  // নিশ্চিত করতে হবে এমন পপআপে "আমি বুঝেছি" চাপলে acknowledge পাঠায় কিনা যাচাই করি।
  it("Notice popup: sends the acknowledgement from I understand", async () => {
    renderHost(
      noticeFeed([noticeItem({ key: "n:ack", show_popup: true, popup_due: true, requires_ack: true, needs_ack: true })]),
    );

    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "notices.actions.acknowledge" }));

    await waitFor(() => expect(postedTo("/notice-feed/acknowledge")).toEqual([{ key: "n:ack" }]));
  });

  // পুরো পাতার লক থাকলে পাতার বদলে নোটিশ দেখায়, কিন্তু সাবস্ক্রিপশন পাতা খোলা থাকে কিনা যাচাই করি।
  it("Notice lock: replaces the page with the notice except on the subscription page", () => {
    const lock = noticeItem({
      key: "r:expired:1:0",
      kind: "rule",
      severity: "critical",
      blocks_dashboard: true,
      cta: { label: { en: "Pay now", bn: "এখনই দিন" }, url: "/subscription" },
    });

    const locked = renderHost(noticeFeed([lock], lock));
    expect(screen.getByTestId("notice-block")).toHaveTextContent("Maintenance tonight");
    expect(screen.queryByTestId("page")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Pay now" })).toHaveAttribute("href", "/subscription");
    locked.unmount();

    mocks.pathname = "/subscription";
    renderHost(noticeFeed([lock], lock));
    expect(screen.getByTestId("page")).toBeInTheDocument();
    expect(screen.queryByTestId("notice-block")).not.toBeInTheDocument();
  });

  // বোর্ড কার্ড ও হেডারের বোতামে অপঠিত সংখ্যা দেখায়, আর বোর্ডের নোটিশ খুললে "দেখা হয়েছে" পাঠায় কিনা যাচাই করি।
  it("Notice board: shows the unread count, opens a notice and marks it seen", async () => {
    renderHost(
      noticeFeed([noticeItem({ key: "n:1" }), noticeItem({ key: "n:2", title: { en: "Office closed", bn: "অফিস বন্ধ" } })]),
      "staff",
      <NoticeBoardCard />,
    );

    expect(screen.getByTestId("notice-header-badge")).toHaveTextContent("2");
    expect(screen.getByTestId("notice-header-button")).toHaveAttribute("href", "/notice-board");

    await userEvent.click(within(screen.getByTestId("notice-board-card")).getByText("Office closed"));

    expect(await screen.findByRole("dialog")).toHaveTextContent("Office closed");
    await waitFor(() => expect(postedTo("/notice-feed/seen")).toEqual([{ key: "n:2" }]));
    expect(screen.getByTestId("notice-header-badge")).toHaveTextContent("1");
  });

  // ছবিসহ নোটিশ খুললে ছবিটি API হোস্টের ঠিকানা থেকে দেখায়, আর ছবি ছাড়া নোটিশে ছবির ফ্রেম থাকে না কিনা যাচাই করি।
  it("Notice image: shows in the opened notice only when the notice has one", async () => {
    renderHost(
      noticeFeed([
        noticeItem({ key: "n:1", title: { en: "New year offer", bn: "নববর্ষের অফার" }, image: "/uploads/files/notice/offer.png" }),
        noticeItem({ key: "n:2", title: { en: "Office closed", bn: "অফিস বন্ধ" } }),
      ]),
      "staff",
      <NoticeBoardCard />,
    );

    await userEvent.click(within(screen.getByTestId("notice-board-card")).getByText("New year offer"));
    const picture = within(await screen.findByRole("dialog")).getByRole("img", { name: "New year offer" });
    expect(picture.getAttribute("src")).toMatch(/\/uploads\/files\/notice\/offer\.png$/);

    await userEvent.keyboard("{Escape}");
    await userEvent.click(within(screen.getByTestId("notice-board-card")).getByText("Office closed"));
    expect(await screen.findByRole("dialog")).toHaveTextContent("Office closed");
    expect(screen.queryByTestId("notice-image")).not.toBeInTheDocument();
  });

  // বোর্ডে কোনো নোটিশ না থাকলে কার্ডটি কিছুই দেখায় না কিনা যাচাই করি।
  it("Notice board: renders nothing without board notices", () => {
    renderHost(noticeFeed([noticeItem({ show_board: false, show_banner: true })]), "staff", <NoticeBoardCard />);

    expect(screen.queryByTestId("notice-board-card")).not.toBeInTheDocument();
  });

  // গ্রাহক পোর্টালে কাজগুলো গ্রাহকের নিজের ঠিকানায় যায় কিনা যাচাই করি।
  it("Client portal notices: send actions to the client notice board path", async () => {
    renderHost(noticeFeed([noticeItem({ key: "n:c", show_banner: true })]), "client");

    await userEvent.click(screen.getByRole("button", { name: "notices.actions.dismiss" }));

    await waitFor(() => expect(postedTo("/client-notice-board/dismiss")).toEqual([{ key: "n:c" }]));
    expect(postedTo("/notice-feed/dismiss")).toEqual([]);
  });
});
