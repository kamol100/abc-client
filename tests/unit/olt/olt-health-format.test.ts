import { describe, expect, it } from "vitest";
import {
    formatReading,
    gaugeFraction,
    niceAxisMax,
    ponTypes,
    portTone,
    portUsePct,
    shortPortName,
    trendAxisMax,
    trendRuns,
} from "@/components/olt/health/olt-health-format";
import type { HealthTrendPoint } from "@/components/olt/health/olt-health-type";

const point = (at: string, cpu: number | null, extra: Partial<HealthTrendPoint> = {}): HealthTrendPoint => ({
    at,
    cpu_pct: cpu,
    memory_pct: null,
    chassis_temp_c: null,
    onus_online: null,
    onus_total: null,
    ...extra,
});

describe("OLT health format helpers", () => {
    // গেজ কতটা ভরবে তা ০ থেকে ১ এর মধ্যে থাকে এবং মান না থাকলে খালি থাকে কি না যাচাই করি।
    it("Gauge fill: clamps the value between empty and full, and stays empty without a value", () => {
        expect(gaugeFraction(9, 100)).toBe(0.09);
        expect(gaugeFraction(140, 100)).toBe(1);
        expect(gaugeFraction(-5, 100)).toBe(0);
        expect(gaugeFraction(null, 100)).toBe(0);
    });

    // CPU, তাপমাত্রা ও অনলাইন ONU এর মান সঠিক একক সহ দেখানো হয় এবং মান না থাকলে ড্যাশ দেখায় কি না যাচাই করি।
    it("Reading text: shows percent, degrees and ONU counts, and a dash without a value", () => {
        expect(formatReading("cpu_pct", 9)).toBe("9%");
        expect(formatReading("memory_pct", 75.46)).toBe("75.5%");
        expect(formatReading("chassis_temp_c", 29)).toBe("29°C");
        expect(formatReading("onus_online", 164.6)).toBe("165");
        expect(formatReading("cpu_pct", null)).toBe("—");
    });

    // চার্টের নিচে পোর্টের নাম ছোট করে শুধু স্লট/পোর্ট নম্বর দেখানো হয় কি না যাচাই করি।
    it("Port label: shortens BDCOM, VSOL and Huawei port names to the slot and port numbers", () => {
        expect(shortPortName("EPON0/1")).toBe("0/1");
        expect(shortPortName("GPON 0/1/0")).toBe("0/1/0");
        expect(shortPortName("uplink")).toBe("uplink");
    });

    // পোর্ট কতটা ভরা তার শতাংশ এবং রং (খালি, ঠিক আছে, ব্যস্ত, পূর্ণ) সঠিক কি না যাচাই করি।
    it("Port use: gives the percent of capacity and the empty, ok, busy and full tones", () => {
        expect(portUsePct({ onu_total: 20, capacity: 64 })).toBe(31);
        expect(portTone({ onu_total: 0, capacity: 64 })).toBe("empty");
        expect(portTone({ onu_total: 20, capacity: 64 })).toBe("ok");
        expect(portTone({ onu_total: 52, capacity: 64 })).toBe("busy");
        expect(portTone({ onu_total: 64, capacity: 64 })).toBe("full");
    });

    // ওএলটির পোর্টের ধরন (GPON, EPON বা দুটোই) এক লাইনে দেখানো হয় কি না যাচাই করি।
    it("PON type badge: lists GPON and EPON once each, and nothing when no type is known", () => {
        expect(ponTypes([{ type: "EPON" }, { type: "EPON" }])).toBe("EPON");
        expect(ponTypes([{ type: "EPON" }, { type: "GPON" }])).toBe("GPON + EPON");
        expect(ponTypes([{ type: null }])).toBeNull();
    });

    // অক্ষের সর্বোচ্চ মান পড়তে সহজ সংখ্যায় গোল করা হয় এবং শতাংশ সবসময় ১০০ থাকে কি না যাচাই করি।
    it("Chart axis: rounds peaks up to readable numbers and keeps percentages at 100", () => {
        expect(niceAxisMax(64, 8)).toBe(64);
        expect(niceAxisMax(70, 8)).toBe(100);
        expect(niceAxisMax(0, 8)).toBe(10);
        expect(trendAxisMax("cpu_pct", [point("2026-12-12T00:00:00Z", 30)])).toBe(100);
        expect(trendAxisMax("chassis_temp_c", [point("2026-12-12T00:00:00Z", null, { chassis_temp_c: 35 })], 60)).toBe(100);
        expect(trendAxisMax("onus_online", [point("2026-12-12T00:00:00Z", null, { onus_online: 165, onus_total: 211 })])).toBe(250);
    });

    // মান না থাকলে বা অনেকক্ষণ পোল না হলে ট্রেন্ড লাইন ভেঙে যায়, ফাঁকা জায়গা জোড়া লাগে না কি না যাচাই করি।
    it("Trend line: breaks at a missing value and at a long gap between readings", () => {
        const runs = trendRuns(
            [
                point("2026-12-12T00:00:00Z", 10),
                point("2026-12-12T00:10:00Z", 12),
                point("2026-12-12T00:20:00Z", null),
                point("2026-12-12T00:30:00Z", 14),
                point("2026-12-12T00:40:00Z", 15),
                point("2026-12-12T03:00:00Z", 16),
            ],
            "cpu_pct",
        );

        expect(runs.map((run) => run.map((p) => p.value))).toEqual([[10, 12], [14, 15], [16]]);
    });
});
