import { describe, expect, it } from "vitest";
import {
  formatDistance,
  metersBetween,
  nearestStaff,
  parseStaffLocations,
  parseStaffRoutes,
  phoneProblem,
  roughAccuracy,
  routeTimeRange,
  routeUntil,
  staffColor,
  staffInitials,
  staffPosition,
  staffStatus,
  STAFF_COLORS,
} from "@/components/staff-locations/staff-location-data";

const NOW = Date.parse("2026-12-05T08:30:00+00:00");

const row = (overrides: Record<string, unknown> = {}) => ({
  id: "staff-1",
  name: "Rakib Hasan",
  designation: "Bill collector",
  phone: "01712345678",
  roles: ["Collector"],
  on_duty: true,
  duty: { started_at: "2026-12-05T03:02:00+00:00", ended_at: null, end_reason: null },
  location: [23.8103, 90.4125],
  located_at: "2026-12-05T08:29:50+00:00",
  ...overrides,
});

const parseOne = (overrides: Record<string, unknown> = {}) =>
  parseStaffLocations({ staff: [row(overrides)] }).staff[0];

describe("parseStaffLocations", () => {
  // স্টাফ লোকেশন তালিকা পার্স হয় কি না যাচাই করি: স্টাফ, সার্ভারের সময় ও সিগন্যাল হারানোর সীমা ঠিকভাবে আসে।
  it("Staff locations list: reads staff, server time and the no-signal limit", () => {
    const list = parseStaffLocations({
      staff: [row()],
      server_time: "2026-12-05T08:30:00+00:00",
      stale_after_seconds: 90,
      interval_seconds: 20,
    });

    expect(list.staff.map((item) => item.name)).toEqual(["Rakib Hasan"]);
    expect(list.staff[0].location).toEqual([23.8103, 90.4125]);
    expect(list.serverTimeMs).toBe(NOW);
    expect(list.staleAfterSeconds).toBe(90);
    expect(list.intervalSeconds).toBe(20);
  });

  // ভুল সারি বাদ পড়ে এবং অনুপস্থিত মানের জন্য ডিফল্ট ব্যবহার হয় কি না যাচাই করি, যাতে পুরো ম্যাপ ব্যর্থ না হয়।
  it("Staff locations list: drops rows that do not match and falls back to defaults", () => {
    const list = parseStaffLocations({ staff: [null, { name: "No id" }, row({ id: "staff-2", location: null })] });

    expect(list.staff.map((item) => item.id)).toEqual(["staff-2"]);
    expect(list.serverTimeMs).toBeNull();
    expect(list.staleAfterSeconds).toBe(120);
    expect(list.intervalSeconds).toBe(15);
    for (const payload of [undefined, null, "oops", []]) {
      expect(parseStaffLocations(payload).staff).toEqual([]);
    }
  });
});

describe("staffStatus", () => {
  // স্টাফের অবস্থা নির্ধারণ যাচাই করি: ডিউটিতে, সিগন্যাল নেই, ডিউটি শেষ এবং আজ ডিউটিতে নেই — চারটি ক্ষেত্রই।
  it.each([
    ["On duty with a fresh position", {}, "on_duty"],
    ["On duty, last position 5 minutes old", { located_at: "2026-12-05T08:25:00+00:00" }, "no_signal"],
    ["On duty, no position sent yet", { location: null, located_at: null }, "no_signal"],
    [
      "Duty ended today",
      { on_duty: false, duty: { started_at: "2026-12-05T03:00:00+00:00", ended_at: "2026-12-05T07:12:00+00:00" } },
      "off_duty",
    ],
    ["No duty today", { on_duty: false, duty: null, location: null, located_at: null }, "not_today"],
  ])("Staff status - %s: shows %s", (_title, overrides, expected) => {
    expect(staffStatus(parseOne(overrides), NOW, 120)).toBe(expected);
  });
});

describe("staff marker helpers", () => {
  // মার্কারের আদ্যক্ষর, রং এবং অবস্থান ঠিকভাবে তৈরি হয় কি না যাচাই করি; (0,0) অবস্থান বাদ পড়ে।
  it("Staff marker: builds initials, repeats the colour palette and ignores a 0,0 position", () => {
    expect(staffInitials("Rakib Hasan")).toBe("RH");
    expect(staffInitials("  sumon ")).toBe("S");
    expect(staffInitials("Md Jewel Rana")).toBe("MR");
    expect(staffInitials("")).toBe("?");
    expect(staffColor(0)).toBe(STAFF_COLORS[0]);
    expect(staffColor(STAFF_COLORS.length + 1)).toBe(STAFF_COLORS[1]);
    expect(staffPosition(parseOne())).toEqual([23.8103, 90.4125]);
    expect(staffPosition(parseOne({ location: [0, 0] }))).toBeNull();
    expect(staffPosition(parseOne({ location: null }))).toBeNull();
  });
});

const routePayload = {
  routes: [
    {
      id: "staff-1",
      duties: [{ started_at: "2026-12-05T03:00:00+00:00", ended_at: null }],
      points: [
        [23.8103, 90.4125, "2026-12-05T03:00:00+00:00"],
        [23.8203, 90.4125, "2026-12-05T03:10:00+00:00"],
        [23.8203, 90.4125, "2026-12-05T03:20:00+00:00"],
        [23.8203, 90.4225, "2026-12-05T03:30:00+00:00"],
        ["bad", 90, "2026-12-05T03:40:00+00:00"],
      ],
      stops: [
        { location: [23.8203, 90.4125], from: "2026-12-05T03:10:00+00:00", to: "2026-12-05T03:20:00+00:00", minutes: 10 },
        { location: null, from: "x", to: "y", minutes: 1 },
      ],
      distance_m: 2137,
    },
    { name: "no id" },
  ],
};

describe("route history", () => {
  // রুটের পেলোড পার্স হয় কি না যাচাই করি: ভুল পয়েন্ট ও বিরতি বাদ পড়ে, দূরত্ব ও ডিউটি শুরুর সময় থাকে।
  it("Route history: reads points, stops and distance and drops what does not match", () => {
    const [route, ...rest] = parseStaffRoutes(routePayload);

    expect(rest).toEqual([]);
    expect(route.points).toHaveLength(4);
    expect(route.stops).toHaveLength(1);
    expect(route.stops[0].minutes).toBe(10);
    expect(route.distanceM).toBe(2137);
    expect(route.firstDutyStartMs).toBe(Date.parse("2026-12-05T03:00:00+00:00"));
    expect(parseStaffRoutes(null)).toEqual([]);
  });

  // পুরো দিনের রুটে API-র দূরত্ব ব্যবহার হয় এবং শেষ পয়েন্টই অবস্থান হয় কি না যাচাই করি।
  it("Route history - whole day: uses the API distance and ends at the last point", () => {
    const [route] = parseStaffRoutes(routePayload);
    const view = routeUntil(route, null);

    expect(view.path).toHaveLength(4);
    expect(view.position).toEqual([23.8203, 90.4225]);
    expect(view.stops).toHaveLength(1);
    expect(view.distanceM).toBe(2137);
  });

  // নির্দিষ্ট সময় পর্যন্ত রুট কাটা হয় কি না যাচাই করি: পথ, অবস্থান, বিরতি ও দূরত্ব ওই সময় পর্যন্ত সীমিত থাকে।
  it("Route history - earlier time: cuts the path, position, stops and distance at that time", () => {
    const [route] = parseStaffRoutes(routePayload);

    const early = routeUntil(route, Date.parse("2026-12-05T03:05:00+00:00"));
    expect(early.path).toHaveLength(1);
    expect(early.position).toEqual([23.8103, 90.4125]);
    expect(early.stops).toEqual([]);
    expect(early.distanceM).toBe(0);

    const later = routeUntil(route, Date.parse("2026-12-05T03:25:00+00:00"));
    expect(later.path).toHaveLength(3);
    expect(later.position).toEqual([23.8203, 90.4125]);
    expect(later.stops).toHaveLength(1);
    expect(later.distanceM).toBeGreaterThan(1050);
    expect(later.distanceM).toBeLessThan(1150);

    expect(routeUntil(route, Date.parse("2026-12-05T02:00:00+00:00")).position).toBeNull();
  });

  // টাইম স্লাইডারের সীমা যাচাই করি: প্রথম ডিউটি শুরু থেকে শেষ পয়েন্ট পর্যন্ত; কোনো পয়েন্ট না থাকলে null।
  it("Route history: the time slider runs from the first duty start to the last point", () => {
    const routes = parseStaffRoutes(routePayload);

    expect(routeTimeRange(routes)).toEqual({
      fromMs: Date.parse("2026-12-05T03:00:00+00:00"),
      toMs: Date.parse("2026-12-05T03:30:00+00:00"),
    });
    expect(routeTimeRange([])).toBeNull();
    expect(routeTimeRange(parseStaffRoutes({ routes: [{ id: "staff-2", points: [], stops: [], duties: [] }] }))).toBeNull();
  });
});

describe("distance helpers", () => {
  // দূরত্বের হিসাব ও লেখা যাচাই করি: মিটার/কিলোমিটার ফরম্যাট এবং ক্লায়েন্টের নিকটতম স্টাফ নির্বাচন।
  it("Distance: measures metres, formats them and picks the nearest staff member", () => {
    const meters = metersBetween([23.8103, 90.4125], [23.8203, 90.4125]);
    expect(meters).toBeGreaterThan(1100);
    expect(meters).toBeLessThan(1120);

    expect(formatDistance(244)).toBe("240 m");
    expect(formatDistance(1234)).toBe("1.2 km");
    expect(formatDistance(-5)).toBe("0 m");

    const nearest = nearestStaff(
      [23.8103, 90.4125],
      [
        { id: "far", position: [23.9, 90.5] },
        { id: "near", position: [23.811, 90.4125] },
      ],
    );
    expect(nearest?.id).toBe("near");
    expect(nearestStaff([23.8103, 90.4125], [])).toBeNull();
  });
});

describe("phoneProblem", () => {
  const phone = (state: Record<string, unknown> | null, overrides: Record<string, unknown> = {}) =>
    parseOne({ phone_state: state, ...overrides });

  // ফোনের রিপোর্ট থেকে লোকেশনের সমস্যার নাম ঠিকভাবে আসে কি না যাচাই করি: আনুমানিক, বন্ধ, অনুমতি নেই, ব্যাটারি সীমা।
  it("Phone problem: names approximate location, location off, refused access and the battery limit", () => {
    expect(phoneProblem(phone({ location_access: "approximate" }))).toBe("approximate");
    expect(phoneProblem(phone({ location_access: "service_off" }))).toBe("service_off");
    expect(phoneProblem(phone({ location_access: "denied" }))).toBe("denied");
    expect(phoneProblem(phone({ location_access: "denied_forever" }))).toBe("denied");
    expect(phoneProblem(phone({ location_access: "granted", battery_restricted: true }))).toBe("battery_restricted");
    expect(phoneProblem(phone({ location_access: "granted", battery_restricted: false }))).toBeNull();
  });

  // কোনো অ্যাপ রিপোর্ট না করলে আর কোনো অবস্থানও না এলে "অ্যাপ রিপোর্ট করছে না" দেখায়, অবস্থান এলে দেখায় না কি না যাচাই করি।
  it("Phone problem: says the app is not reporting only when no position came either", () => {
    expect(phoneProblem(phone({ location_access: null }, { located_at: null, location: null }))).toBe("no_app");
    expect(phoneProblem(phone({ location_access: null }))).toBeNull();
  });

  // পুরনো সার্ভার ফোনের অবস্থা না পাঠালে কোনো সমস্যা দেখায় না কি না যাচাই করি।
  it("Phone problem: shows nothing for an older API without the phone state", () => {
    expect(phoneProblem(parseOne())).toBeNull();
  });
});

describe("roughAccuracy", () => {
  // ১৫০ মিটারের বেশি অনিশ্চিত অবস্থানকে আনুমানিক হিসেবে ধরা হয় কি না যাচাই করি।
  it("Rough position: flags a last position less accurate than 150 m", () => {
    expect(roughAccuracy(parseOne({ accuracy: 1500 }))).toBe(1500);
    expect(roughAccuracy(parseOne({ accuracy: 12 }))).toBeNull();
    expect(roughAccuracy(parseOne())).toBeNull();
  });
});
