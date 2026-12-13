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
});
