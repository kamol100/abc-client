import { describe, expect, it } from "vitest";
import ActivityLogFilterSchema, {
    ACTIVITY_LOG_WATCH_FIELDS,
} from "@/components/activity-logs/activity-log-filter-schema";

describe("ActivityLogFilterSchema", () => {
    // কোম্পানির স্টাফ সারাংশ, রিসেলার, সাবজেক্ট, অ্যাকশন বাই ও তারিখ ফিল্টার পায়।
    it("Build activity log filters - company staff: summary, reseller, subject, action by and date fields are shown", () => {
        const fields = ActivityLogFilterSchema(true);

        expect(fields.map((field) => [field.name, field.type])).toEqual([
            ["summary", "text"],
            ["reseller_id", "dropdown"],
            ["log_name", "dropdown"],
            ["causer_id", "dropdown"],
            ["created_at", "dateRange"],
        ]);
        expect(fields.find((field) => field.name === "log_name")).toMatchObject({ api: "/activity-logs/subjects" });
        expect(fields.find((field) => field.name === "causer_id")).toMatchObject({ api: "/activity-logs/causers" });
    });

    // রিসেলার স্টাফ শুধু নিজের লগ দেখে, তাই রিসেলার ড্রপডাউন দেখানো হয় না।
    it("Build activity log filters - reseller staff: the reseller dropdown is left out", () => {
        const names = ActivityLogFilterSchema(false).map((field) => field.name);

        expect(names).not.toContain("reseller_id");
        expect(names).toEqual(["summary", "log_name", "causer_id", "created_at"]);
    });

    // প্রতিটি ফিল্টার বদলালে তালিকা আবার লোড হয়।
    it("Watch activity log filters - any field changes: every field is watched", () => {
        const names = ActivityLogFilterSchema(true).map((field) => field.name);

        expect([...ACTIVITY_LOG_WATCH_FIELDS].sort()).toEqual([...names].sort());
    });
});
