import { readFileSync } from "node:fs";
import path from "node:path";
import { HELP_ARTICLES, type HelpArticlePolicy } from "@/content/help/catalog";
import { type HelpActor } from "@/lib/help/authorization";
import { readableHelpForRoute } from "@/lib/help/context";
import { projectHelpLibrary } from "@/lib/help/content";
import { helpHeadings } from "@/lib/help/headings";
import { helpArticleView, helpContextResponse } from "@/lib/help/http";
import { safeHelpVideoSrc, safeHostedHelpVideo } from "@/components/help/video-src";
import { helpHostedVideo, helpVideoEmbed } from "@/lib/help/video";
import { validateHelpCoverage } from "@/lib/help/validate";
import { describe, expect, it } from "vitest";

function staff(permissions: string[], extra: Partial<HelpActor> = {}): HelpActor {
  return {
    principal: "staff",
    permissions,
    subscriptionState: "active",
    disabledFeatures: [],
    readOnlyFeatures: [],
    ...extra,
  };
}

const library = projectHelpLibrary(false);

describe("help route context", () => {
  // সহায়তার লেখা ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «returns the action guide when the account can open that form»।
  it("Help article lookup: returns the action guide when the account can open that form", async () => {
    const response = await helpContextResponse(
      new Request("http://help.local/api/help/context?route=/clients/create"),
      { actor: staff(["clients.create"]), library },
    );
    const body = await response.json() as { data: { matched: boolean; page: { id: string; topic: string }[] } };
    expect(body.data.matched).toBe(true);
    expect(body.data.page).toContainEqual(expect.objectContaining({ id: "clients.create", topic: "clients" }));
  });

  // সহায়তার লেখা ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps a forbidden action guide out of the page and falls back to general help»।
  it("Help article lookup: keeps a forbidden action guide out of the page and falls back to general help", async () => {
    const response = await helpContextResponse(
      new Request(`http://help.local/api/help/context?route=${encodeURIComponent("/clients/create?phone=01700000000#note")}`),
      { actor: staff(["clients.access"]), library },
    );
    const body = await response.json() as {
      data: { matched: boolean; path: string | null; page: { id: string; title: string }[]; general: { id: string; title: string }[] };
    };
    const text = JSON.stringify(body);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(body.data.matched).toBe(false);
    expect(body.data.path).toBe("/clients/create");
    expect(body.data.page).toEqual([]);
    expect(body.data.general.map((card) => card.id)).toEqual([
      "support.getting-started",
      "support.contact",
      "support.faq.contact",
    ]);
    expect(text).not.toContain("Add a client");
    expect(text).not.toContain("01700000000");
    expect(text).not.toContain('"topic":"clients"');
  });

  // সহায়তার লেখা ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «returns general help for an unmapped route and hides platform titles»।
  it("Help article lookup: returns general help for an unmapped route and hides platform titles", async () => {
    const response = await helpContextResponse(
      new Request("http://help.local/api/help/context?route=/tables"),
      { actor: staff(["clients.access", "dashboard.access"]), library },
    );
    const body = await response.json() as {
      data: { matched: boolean; page: { title: string }[]; general: { id: string }[] };
    };
    const text = JSON.stringify(body);
    expect(body.data.matched).toBe(false);
    expect(body.data.page).toEqual([]);
    expect(body.data.general.map((card) => card.id)).toContain("support.getting-started");
    expect(text).not.toContain("Platform inbox");
    expect(text).not.toContain("tenant companies");

    const companies = readableHelpForRoute(staff(["dashboard.access"]), HELP_ARTICLES, "/companies");
    expect(companies.page).toEqual([]);
    expect(companies.general.map((article) => article.id)).not.toContain("companies.overview");

    const inbox = await helpContextResponse(
      new Request("http://help.local/api/help/context?route=/platform-support-admin"),
      { actor: staff(["platform-support.access"]), library },
    );
    const inboxText = await inbox.text();
    expect(inboxText).not.toContain("Platform inbox");
    expect(inboxText).not.toContain("platform.inbox");
  });

  // সহায়তার লেখা ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows the platform inbox only to an account with the admin permission»।
  it("Help article lookup: shows the platform inbox only to an account with the admin permission", async () => {
    const response = await helpContextResponse(
      new Request("http://help.local/api/help/context?route=/platform-support-admin"),
      { actor: staff(["platform-support-admin.access"]), library },
    );
    const body = await response.json() as { data: { matched: boolean; page: { id: string }[] } };
    expect(body.data.matched).toBe(true);
    expect(body.data.page.map((card) => card.id)).toContain("platform.inbox");
  });
});

describe("help video fixtures", () => {
  const fixture = "FixtureVid1";

  // সহায়তার লেখা ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «builds a privacy-enhanced embed without autoplay»।
  it("Help article lookup: builds a privacy-enhanced embed without autoplay", () => {
    const embed = helpVideoEmbed(fixture);
    expect(embed?.src.startsWith("https://www.youtube-nocookie.com/embed/")).toBe(true);
    expect(embed?.src).not.toMatch(/autoplay/i);
    expect(helpVideoEmbed("short")).toBeNull();
    expect(helpVideoEmbed("bad id here!")).toBeNull();
    expect(safeHelpVideoSrc(embed?.src)).toBe(embed?.src);
    expect(safeHelpVideoSrc("https://www.youtube.com/embed/FixtureVid1")).toBeNull();
    expect(safeHelpVideoSrc(`${embed?.src}&autoplay=1`)).toBeNull();
  });

  // সহায়তার লেখা ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps Bangla text beside an English-only video id»।
  it("Help article lookup: keeps Bangla text beside an English-only video id", () => {
    const article = HELP_ARTICLES.find((item) => item.id === "clients.create");
    expect(article).toBeDefined();
    const withVideo: HelpArticlePolicy = { ...article!, videos: { en: fixture } };
    const view = helpArticleView(
      { ...library, articles: [withVideo] },
      staff(["clients.create"]),
      withVideo,
      "bn",
    );
    expect(view?.locale).toBe("bn");
    expect(view?.video).toMatchObject({ id: fixture, spoken_locale: "en" });
    expect(view?.video?.src).not.toMatch(/autoplay/i);
    expect(view?.title).not.toBe("Add a client");
  });

  // আমাদের সার্ভারে রাখা ভিডিও শুধু লগইন-করা রুট দিয়ে চলে, আর বাইরের ঠিকানা কখনো গ্রহণ করা হয় না, তা যাচাই করি।
  it("Help article lookup: plays a video kept on our server through the signed-in route", () => {
    const article = HELP_ARTICLES.find((item) => item.id === "clients.create");
    const hosted: HelpArticlePolicy = { ...article!, hostedVideo: { poster: true }, videos: { en: fixture } };
    const view = helpArticleView({ ...library, articles: [hosted] }, staff(["clients.create"]), hosted, "bn");
    expect(view?.video).toEqual({
      id: "clients.create", source: "hosted", spoken_locale: null,
      src: "/api/help/video/clients.create/video", poster: "/api/help/video/clients.create/poster",
    });
    expect(view?.video_status).toBe("configured");
    expect(safeHostedHelpVideo(view?.video?.src, "video")).toBe("/api/help/video/clients.create/video");
    expect(safeHostedHelpVideo(view?.video?.poster, "video")).toBeNull();
    expect(safeHostedHelpVideo("https://elsewhere.example/api/help/video/clients.create/video", "video")).toBeNull();
    expect(helpHostedVideo("clients.create", { poster: false })).toEqual({ src: "/api/help/video/clients.create/video", poster: null });
    expect(helpHostedVideo("../clients", { poster: true })).toBeNull();
    expect(helpHostedVideo("clients.create", null)).toBeNull();
  });

  // ভিডিওর নিচে আগের ও পরের ভিডিও ঠিক ক্রমে আসে কি না, এবং প্রথম ও শেষ ভিডিওতে ফাঁকা থাকে কি না যাচাই করি।
  it("Help article lookup: names the previous and next video in the order of the Videos tab", () => {
    const ids = ["clients.overview", "clients.create", "clients.edit"];
    const videos = ids.map((id) => ({ ...HELP_ARTICLES.find((item) => item.id === id)!, hostedVideo: { poster: id !== "clients.edit" } }));
    const plain = HELP_ARTICLES.find((item) => item.id === "clients.archive")!;
    const articles: HelpArticlePolicy[] = [videos[0], plain, videos[1], videos[2]];
    const actor = staff(["clients.access", "clients.create", "clients.edit", "clients.archive"]);
    const view = (article: HelpArticlePolicy) => helpArticleView({ ...library, articles }, actor, article, "en");
    expect(view(videos[1])?.video_neighbours).toEqual({
      previous: { slug: videos[0].slug, title: view(videos[0])?.title, poster: "/api/help/video/clients.overview/poster" },
      next: { slug: videos[2].slug, title: view(videos[2])?.title, poster: null },
    });
    expect(view(videos[0])?.video_neighbours.previous).toBeNull();
    expect(view(videos[2])?.video_neighbours.next).toBeNull();
    expect(view(plain)?.video_neighbours).toEqual({ previous: null, next: null });
    expect(view(videos[1])?.video_list.map((item) => [item.slug, item.current])).toEqual([
      [videos[0].slug, false], [videos[1].slug, true], [videos[2].slug, false],
    ]);
    expect(view(plain)?.video_list).toEqual([]);
  });

  // ভিডিওর পাতায় একই ক্যাটাগরির ভিডিওগুলোই প্লেলিস্ট হয়, আর আগের ও পরের ভিডিও সেই ক্যাটাগরির ভেতর থেকেই আসে কি না যাচাই করি।
  it("Help article lookup: builds a playlist from the videos of the same category", () => {
    const clients = { key: "clients", label: "Clients and connections" };
    const billing = { key: "billing", label: "Billing and finance" };
    const make = (id: string, category: { key: string; label: string }): HelpArticlePolicy =>
      ({ ...HELP_ARTICLES.find((item) => item.id === id)!, hostedVideo: { poster: false }, category });
    const articles = [make("clients.overview", clients), make("invoices.overview", billing), make("clients.create", clients), make("clients.edit", clients)];
    const actor = staff(["clients.access", "clients.create", "clients.edit", "invoices.access"]);
    const view = (article: HelpArticlePolicy) => helpArticleView({ ...library, articles }, actor, article, "en");
    const middle = view(articles[2])?.video_playlist;
    expect(middle?.category).toEqual(clients);
    expect(middle?.videos.map((item) => [item.slug, item.current])).toEqual([
      [articles[0].slug, false], [articles[2].slug, true], [articles[3].slug, false],
    ]);
    expect(middle?.previous?.slug).toBe(articles[0].slug);
    expect(middle?.next?.slug).toBe(articles[3].slug);
    // The video before it in the whole list is a billing one; the playlist skips it.
    expect(view(articles[2])?.video_neighbours.previous?.slug).toBe(articles[1].slug);
    const alone = view(articles[1])?.video_playlist;
    expect(alone).toMatchObject({ category: billing, previous: null, next: null });
    expect(alone?.videos).toHaveLength(1);
  });
});

describe("help headings and coverage", () => {
  // সহায়তার লেখা ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «assigns stable heading ids without dropping Bangla»।
  it("Help article lookup: assigns stable heading ids without dropping Bangla", () => {
    const headings = helpHeadings("## Open the form\n### Open the form\n## ক্লায়েন্ট যোগ\n");
    expect(headings.map((heading) => heading.id)).toEqual(["open-the-form", "open-the-form-2", "ক্লায়েন্ট-যোগ"]);
  });

  // সহায়তার লেখা ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «covers the dashboard inventory without a published video url»।
  it("Help article lookup: covers the dashboard inventory without a published video url", () => {
    const root = path.join(process.cwd(), "content/help");
    const raw = readFileSync(path.join(root, "coverage.json"), "utf8");
    const permissions = JSON.parse(readFileSync(path.join(root, "permission-catalog.json"), "utf8")) as { permissions: string[] };
    const coverage = JSON.parse(raw) as { entries: { video_status: string }[]; excluded: { route: string }[] };
    expect(raw).not.toMatch(/https?:\/\/|youtu\.be/i);
    expect(coverage.entries.every((entry) => entry.video_status === "not_configured")).toBe(true);
    expect(coverage.excluded.map((item) => item.route)).toEqual(expect.arrayContaining([
      "/tables",
      "/setting/general",
    ]));
    expect(validateHelpCoverage({
      coverage: JSON.parse(raw),
      articles: HELP_ARTICLES,
      permissions: new Set(permissions.permissions),
      raw,
    })).toEqual([]);
    expect(HELP_ARTICLES.every((article) => !article.videos?.en && !article.videos?.bn)).toBe(true);
  });

  // সহায়তার লেখা ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps the same help translation keys in English and Bangla»।
  it("Help article lookup: keeps the same help translation keys in English and Bangla", () => {
    const english = JSON.parse(readFileSync(path.join(process.cwd(), "public/lang/en.json"), "utf8")) as { help: Record<string, unknown> };
    const bangla = JSON.parse(readFileSync(path.join(process.cwd(), "public/lang/bn.json"), "utf8")) as { help: Record<string, unknown> };
    const flatten = (value: unknown, prefix = ""): string[] => {
      if (!value || typeof value !== "object" || Array.isArray(value)) return [prefix];
      return Object.entries(value).flatMap(([key, child]) => flatten(child, prefix ? `${prefix}.${key}` : key));
    };
    expect(flatten(bangla.help).sort()).toEqual(flatten(english.help).sort());
    expect(bangla.help.description).not.toBe(english.help.description);
  });
});

// উদ্দেশ্য: পাবলিক ভিডিওর পথ সাইন ইন ছাড়াই খোলে, কিন্তু স্টাফের ভিডিও পাতা খোলে না।
it("Opening /watch needs no sign-in, while the staff video pages still do", async () => {
  const { isPublicPathname } = await import("@/lib/auth/public-routes");
  expect(isPublicPathname("/watch/pay-by-bkash")).toBe(true);
  expect(isPublicPathname("/watch")).toBe(true);
  expect(isPublicPathname("/videos/pay-by-bkash")).toBe(false);
  expect(isPublicPathname("/watching")).toBe(false);
});
