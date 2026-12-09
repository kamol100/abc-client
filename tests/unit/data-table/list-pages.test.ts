import { describe, expect, it } from "vitest";
import en from "@/public/lang/en.json";
import bn from "@/public/lang/bn.json";
import {
  LIST_PAGES,
  LIST_PAGE_IDS,
  filterPositionKey,
  rowActionsKey,
  toFilterPosition,
} from "@/components/data-table/toolbar/list-pages";
import { toRowActionsStyle } from "@/components/data-table/row-actions/row-actions-style";
import { readSetting } from "@/components/settings/core/values";
import { settingLabelKey } from "@/components/settings/registry/fields";
import { FILTER_POSITION_OPTIONS, ROW_ACTIONS_OPTIONS } from "@/components/settings/registry/options";

function lookup(dict: unknown, key: string): unknown {
  return key.split(".").reduce<unknown>(
    (node, part) => (node && typeof node === "object" ? (node as Record<string, unknown>)[part] : undefined),
    dict,
  );
}

describe("list pages", () => {
  // তালিকার সারি, ফিল্টার ও পেজ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «reads 'below' and treats anything else as inline»।
  it("List pages: reads 'below' and treats anything else as inline", () => {
    expect(toFilterPosition("below")).toBe("below");
    for (const raw of ["inline", undefined, null, "", "BELOW", 1]) expect(toFilterPosition(raw)).toBe("inline");
    expect(readSetting(filterPositionKey("invoices"), "below")).toBe("below");
    expect(readSetting(filterPositionKey("invoices"), "sideways")).toBe("inline");
  });

  // সারির অ্যাকশন সেটিং শুধু "dropdown" বা "icons" মানে, অন্য যেকোনো মান হলে পেজের আগের (ডিফল্ট) স্টাইল ফেরত দেয় কি না যাচাই করি।
  it("List pages - Row actions setting: reads dropdown or icons and falls back to the page's previous style", () => {
    expect(toRowActionsStyle("icons", "dropdown")).toBe("icons");
    expect(toRowActionsStyle("dropdown", "icons")).toBe("dropdown");
    for (const raw of [undefined, null, "", "rail", "ICONS", 1]) expect(toRowActionsStyle(raw, "icons")).toBe("icons");
    // Clients had a menu and invoices had icons before the setting existed.
    expect(readSetting(rowActionsKey("clients"), undefined)).toBe("dropdown");
    expect(readSetting(rowActionsKey("invoices"), undefined)).toBe("icons");
    expect(readSetting(rowActionsKey("invoices"), "dropdown")).toBe("dropdown");
  });

  // তালিকার সারি, ফিল্টার ও পেজ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «has every %s translation the ⚙ dialogs need»।
  it.each([
    ["en", en],
    ["bn", bn],
  ])("List pages: has every %s translation the ⚙ dialogs need", (_lang, dict) => {
    const keys = [
      ...LIST_PAGE_IDS.map((page) => LIST_PAGES[page]),
      settingLabelKey(filterPositionKey("invoices")),
      "settings.groups.filter",
      "settings.sections.list_page.description",
      ...FILTER_POSITION_OPTIONS.map((option) => option.label),
      settingLabelKey(rowActionsKey("invoices")),
      "settings.fields.row_actions.description",
      "settings.groups.row_actions",
      ...ROW_ACTIONS_OPTIONS.map((option) => option.label),
    ];
    expect(keys.filter((key) => typeof lookup(dict, key) !== "string")).toEqual([]);
  });
});
