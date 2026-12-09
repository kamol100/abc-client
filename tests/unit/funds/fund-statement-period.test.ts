import { describe, expect, it } from "vitest";
import { isValidPeriod, matchingPreset, shiftPeriod, statementPeriod } from "@/components/funds/fund-statement-period";

describe("Fund statement period", () => {
  const today = new Date(2026, 1, 9, 23, 30);

  // আজ, এই মাস ও এই বছর বোতামে সঠিক শুরু ও শেষ তারিখ আসে কি না যাচাই করি (লিপ ইয়ার নয় এমন ফেব্রুয়ারিসহ)।
  it("Fund statement: gives the day, the whole month and the whole year for each preset", () => {
    expect(statementPeriod("today", today)).toEqual({ from: "2026-02-09", to: "2026-02-09" });
    expect(statementPeriod("month", today)).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(statementPeriod("year", today)).toEqual({ from: "2026-01-01", to: "2026-12-31" });
  });

  // বাছাই করা তারিখ কোনো প্রিসেটের সাথে মিললে সেই বোতাম চিহ্নিত হয়, না মিললে কোনোটিই নয়।
  it("Fund statement: marks the preset that matches the chosen dates and none for a custom range", () => {
    expect(matchingPreset({ from: "2026-02-01", to: "2026-02-28" }, today)).toBe("month");
    expect(matchingPreset({ from: "2026-02-09", to: "2026-02-09" }, today)).toBe("today");
    expect(matchingPreset({ from: "2026-02-02", to: "2026-02-28" }, today)).toBeNull();
  });

  // খালি তারিখ বা শেষ তারিখ শুরুর আগে হলে পিরিয়ড অবৈধ ধরা হয়, যাতে API কল না যায়।
  it("Fund statement: treats an empty date or an end before the start as not a valid period", () => {
    expect(isValidPeriod({ from: "2026-02-01", to: "2026-02-01" })).toBe(true);
    expect(isValidPeriod({ from: "", to: "2026-02-01" })).toBe(false);
    expect(isValidPeriod({ from: "2026-02-10", to: "2026-02-01" })).toBe(false);
  });

  // গতকাল ও গত ৭ দিনের বোতামে সঠিক তারিখ আসে, মাসের শুরুতেও আগের মাসে যায় কিনা যাচাই করি।
  it("Fund statement: gives yesterday and the last 7 days, across the start of a month", () => {
    const first = new Date(2026, 2, 1, 8, 0);
    expect(statementPeriod("yesterday", first)).toEqual({ from: "2026-02-28", to: "2026-02-28" });
    expect(statementPeriod("last7", first)).toEqual({ from: "2026-02-23", to: "2026-03-01" });
    expect(matchingPreset({ from: "2026-02-08", to: "2026-02-08" }, today)).toBe("yesterday");
  });

  // আগের/পরের বোতামে একই দৈর্ঘ্যের সময়কাল আসে: দিন থেকে দিন, পুরো মাস থেকে পুরো মাস কিনা যাচাই করি।
  it("Fund statement: moves a day by a day, 7 days by 7 days and a whole month to the next month", () => {
    expect(shiftPeriod({ from: "2026-03-01", to: "2026-03-01" }, -1)).toEqual({ from: "2026-02-28", to: "2026-02-28" });
    expect(shiftPeriod({ from: "2026-02-23", to: "2026-03-01" }, 1)).toEqual({ from: "2026-03-02", to: "2026-03-08" });
    expect(shiftPeriod({ from: "2026-01-01", to: "2026-01-31" }, 1)).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(shiftPeriod({ from: "2026-03-01", to: "2026-03-31" }, -1)).toEqual({ from: "2026-02-01", to: "2026-02-28" });
  });
});
