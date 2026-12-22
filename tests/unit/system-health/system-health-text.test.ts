import { describe, expect, it } from "vitest";
import en from "@/public/lang/en.json";
import bn from "@/public/lang/bn.json";

type Texts = Record<string, Record<string, string>>;

const checks = (lang: typeof en) => (lang.system_health.checks as unknown as Texts);
const placeholders = (text: string) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]).sort();

describe("System health text", () => {
  // প্রতিটি চেকের ইংরেজি ও বাংলা লেখায় একই অংশ (title, what, todo…) এবং একই {{placeholder}} আছে কি না যাচাই করি।
  it("Check text in English and Bengali: every check has the same parts and the same placeholders", () => {
    expect(Object.keys(checks(bn)).sort()).toEqual(Object.keys(checks(en)).sort());
    for (const [check, parts] of Object.entries(checks(en))) {
      expect(Object.keys(checks(bn)[check]).sort(), check).toEqual(Object.keys(parts).sort());
      for (const [part, text] of Object.entries(parts)) {
        expect(placeholders(checks(bn)[check][part]), `${check}.${part}`).toEqual(placeholders(text));
      }
    }
  });

  // বিক্রয় মূল্য ০ চেকের কোম্পানি ও রিসেলার দুই রকম লেখা এবং Package কলামের নাম আছে কি না যাচাই করি।
  it("Reseller package with selling price 0: has company and reseller wording, how to fix, and a Package column", () => {
    for (const lang of [en, bn]) {
      const text = checks(lang).reseller_package_zero_price;
      for (const part of ["title", "title_reseller", "what", "what_reseller", "why", "todo", "todo_reseller", "passed", "passed_reseller"]) {
        expect(text[part], part).toBeTruthy();
      }
      expect(placeholders(text.title)).toEqual(["packages"]);
      expect(placeholders(text.what)).toEqual(["clients"]);
      expect((lang.system_health.columns as Record<string, string>).package).toBeTruthy();
    }
  });

  // হটস্পটের চারটি চেকের লেখা, জোনের সংখ্যার জায়গা এবং তাদের কলাম ও কারণের নাম দুই ভাষায় আছে কি না যাচাই করি।
  it("Hotspot checks: each has its text with the zone count, and its columns and reasons are named", () => {
    for (const lang of [en, bn]) {
      for (const check of ["hotspot_router_silent", "hotspot_zone_without_package", "hotspot_online_sale_closed", "hotspot_owner_without_access"]) {
        const text = checks(lang)[check];
        for (const part of ["title", "what", "why", "todo", "passed"]) expect(text[part], `${check}.${part}`).toBeTruthy();
        expect(placeholders(text.title), check).toEqual(["zones"]);
      }
      const columns = lang.system_health.columns as Record<string, string>;
      for (const column of ["zone", "router", "last_read", "reason", "sale_block", "detail", "reseller"]) expect(columns[column], column).toBeTruthy();
      const hotspot = lang.system_health.hotspot as { never_read: string; sale_block: Record<string, string> };
      expect(hotspot.never_read && hotspot.sale_block.bkash && hotspot.sale_block.books).toBeTruthy();
    }
  });

  // টেলিগ্রাম বট টোকেন না থাকার চেকে ধাপে ধাপে বট ও চ্যানেল তৈরির নিয়ম এবং চ্যানেলের কলামগুলোর নাম আছে কি না যাচাই করি।
  it("Telegram bot token missing: explains step by step how to create the bot and the channel, with channel columns", () => {
    for (const lang of [en, bn]) {
      const text = checks(lang).telegram_bot_missing;
      for (const part of ["title", "what", "why", "todo", "passed"]) expect(text[part], part).toBeTruthy();
      expect(placeholders(text.title)).toEqual(["channels"]);
      expect(text.todo).toContain("@BotFather");
      expect(text.todo.split("\n")).toHaveLength(5);
      const columns = lang.system_health.columns as Record<string, string>;
      for (const column of ["channel", "channel_id", "channel_status"]) expect(columns[column], column).toBeTruthy();
      const statuses = lang.system_health.channel_status as Record<string, string>;
      expect(statuses.active && statuses.inactive).toBeTruthy();
    }
  });

  // ক্লায়েন্ট রাউটারের দুটি চেকের (কপি বন্ধ, নীরব রাউটার) লেখা, সংখ্যার জায়গা এবং Router ও Last check-in কলামের নাম আছে কি না যাচাই করি।
  it("Client router checks: the stopped copy and the silent routers have their text, numbers and columns", () => {
    for (const lang of [en, bn]) {
      const stopped = checks(lang).router_sync_stopped;
      const silent = checks(lang).client_routers_silent;
      for (const part of ["title", "what", "why", "todo", "passed"]) {
        expect(stopped[part], `stopped.${part}`).toBeTruthy();
        expect(silent[part], `silent.${part}`).toBeTruthy();
      }
      expect(placeholders(stopped.title)).toEqual(["minutes"]);
      expect(placeholders(stopped.what)).toEqual(["last_sync"]);
      expect(stopped.todo.split("\n")).toHaveLength(3);
      expect(placeholders(silent.title)).toEqual(["days", "routers"]);
      const columns = lang.system_health.columns as Record<string, string>;
      for (const column of ["client", "username", "router", "last_seen"]) expect(columns[column], column).toBeTruthy();
    }
  });
});
