/**
 * Staff live location: turns the `staff-locations` and `staff-location-routes`
 * API payloads into what the map draws, and holds the small rules the screen
 * shares (status, colours, the route up to a chosen time). No Leaflet import,
 * so it runs during server rendering and in unit tests.
 */

import { z } from "zod";
import type { LatLngTuple } from "leaflet";
import { CoordinateSchema } from "@/components/maps/maps-type";

const DutySchema = z.object({
  started_at: z.string(),
  ended_at: z.string().nullable().optional(),
  end_reason: z.string().nullable().optional(),
});

/** What the staff app last reported about the phone (null access: no app with tracking reported yet). */
const PhoneStateSchema = z
  .object({
    location_access: z.string().nullable().optional(),
    reported_at: z.string().nullable().optional(),
    battery_restricted: z.boolean().nullable().optional().catch(null),
    app_build: z.number().nullable().optional().catch(null),
  })
  .passthrough();

const StaffLocationRowSchema = z
  .object({
    id: z.string().min(1),
    name: z.coerce.string(),
    designation: z.coerce.string().nullable().optional(),
    phone: z.coerce.string().nullable().optional(),
    roles: z.array(z.coerce.string()).optional().default([]),
    on_duty: z.boolean().catch(false),
    duty: DutySchema.nullable().optional(),
    location: CoordinateSchema.nullable().optional(),
    located_at: z.string().nullable().optional(),
    /** How far off the last position may be, in metres. */
    accuracy: z.number().nullable().optional().catch(null),
    phone_state: PhoneStateSchema.nullable().optional().catch(null),
  })
  .passthrough();

export type StaffLocationRow = z.infer<typeof StaffLocationRowSchema>;

export type StaffLocationList = {
  staff: StaffLocationRow[];
  /** Server clock when the list was built (ms), or null when the API did not send it. */
  serverTimeMs: number | null;
  staleAfterSeconds: number;
  intervalSeconds: number;
};

const DEFAULT_STALE_AFTER_SECONDS = 120;
const DEFAULT_INTERVAL_SECONDS = 15;

function toMs(value: unknown): number | null {
  if (typeof value !== "string" || value === "") return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

function positiveNumber(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/** Rows that do not match are dropped instead of failing the whole map. */
export function parseStaffLocations(data: unknown): StaffLocationList {
  const payload = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const rows = Array.isArray(payload.staff) ? payload.staff : [];

  return {
    staff: rows.flatMap((row) => {
      const parsed = StaffLocationRowSchema.safeParse(row);
      return parsed.success ? [parsed.data] : [];
    }),
    serverTimeMs: toMs(payload.server_time),
    staleAfterSeconds: positiveNumber(payload.stale_after_seconds, DEFAULT_STALE_AFTER_SECONDS),
    intervalSeconds: positiveNumber(payload.interval_seconds, DEFAULT_INTERVAL_SECONDS),
  };
}

export type StaffLocationStatus = "on_duty" | "no_signal" | "off_duty" | "not_today";

/**
 * - not_today: no duty today.
 * - off_duty: today's duty has ended (the marker stays at the last place).
 * - no_signal: on duty, but the phone has not sent a position for a while (or not yet).
 * - on_duty: on duty with a fresh position.
 */
export function staffStatus(row: StaffLocationRow, nowMs: number, staleAfterSeconds: number): StaffLocationStatus {
  if (!row.duty) return "not_today";
  if (!row.on_duty) return "off_duty";

  const locatedMs = toMs(row.located_at);
  if (locatedMs === null || nowMs - locatedMs > staleAfterSeconds * 1000) return "no_signal";
  return "on_duty";
}

/**
 * A position less accurate than this is only roughly where the staff member is
 * (approximate location, indoors): the server keeps it off the route. The same
 * value as the API's staff_location.max_accuracy_meters.
 */
export const ROUGH_ACCURACY_METERS = 150;

/** The accuracy of a rough last position, or null when it is accurate (or unknown). */
export function roughAccuracy(row: StaffLocationRow): number | null {
  const accuracy = row.accuracy;
  return typeof accuracy === "number" && accuracy > ROUGH_ACCURACY_METERS ? accuracy : null;
}

export type PhoneProblem = "no_app" | "approximate" | "service_off" | "denied" | "battery_restricted";

/**
 * Why the phone may not share its location as it should, from what the staff
 * app reported:
 * - no_app: no app with tracking ever reported and no position came either
 *   (no app, an old app, or only the web).
 * - approximate / service_off / denied: the phone's location setting.
 * - battery_restricted: allowed, but the battery saver may stop the app.
 * Null when all is set, and for an older API that sends no phone state.
 */
export function phoneProblem(row: StaffLocationRow): PhoneProblem | null {
  const state = row.phone_state;
  if (!state) return null;
  switch (state.location_access) {
    case null:
    case undefined:
    case "":
      return row.located_at ? null : "no_app";
    case "approximate":
      return "approximate";
    case "service_off":
      return "service_off";
    case "denied":
    case "denied_forever":
      return "denied";
    default:
      return state.battery_restricted === true ? "battery_restricted" : null;
  }
}

export function staffPosition(row: StaffLocationRow): LatLngTuple | null {
  const location = row.location;
  if (!location) return null;
  const [lat, lng] = location;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null;
  return [lat, lng];
}

/** Marker and route colours, one per staff member in list order. Mid-tones that carry white text. */
export const STAFF_COLORS = [
  "#2563eb",
  "#be185d",
  "#c2410c",
  "#7c3aed",
  "#0e7490",
  "#4d7c0f",
  "#b91c1c",
  "#a16207",
] as const;

export function staffColor(index: number): string {
  return STAFF_COLORS[((index % STAFF_COLORS.length) + STAFF_COLORS.length) % STAFF_COLORS.length];
}

/** Up to two letters for the marker: first letters of the first and last word. */
export function staffInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = Array.from(words[0])[0] ?? "";
  const last = words.length > 1 ? (Array.from(words[words.length - 1])[0] ?? "") : "";
  return `${first}${last}`.toUpperCase();
}

// ─── Route history ──────────────────────────────────────────────────

export type RoutePoint = { position: LatLngTuple; atMs: number };
export type RouteStop = { position: LatLngTuple; fromMs: number; toMs: number; minutes: number };

export type StaffRoute = {
  id: string;
  points: RoutePoint[];
  stops: RouteStop[];
  /** Whole-day distance from the API, in metres. */
  distanceM: number;
  /** Start of the first duty of the day (ms), when there was one. */
  firstDutyStartMs: number | null;
};

function parsePoint(value: unknown): RoutePoint | null {
  if (!Array.isArray(value) || value.length < 3) return null;
  const lat = Number(value[0]);
  const lng = Number(value[1]);
  const atMs = toMs(value[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || atMs === null) return null;
  return { position: [lat, lng], atMs };
}

function parseStop(value: unknown): RouteStop | null {
  if (!value || typeof value !== "object") return null;
  const stop = value as Record<string, unknown>;
  const location = CoordinateSchema.safeParse(stop.location);
  const fromMs = toMs(stop.from);
  const stopToMs = toMs(stop.to);
  if (!location.success || !location.data || fromMs === null || stopToMs === null) return null;
  return { position: location.data, fromMs, toMs: stopToMs, minutes: Math.max(0, Math.round(Number(stop.minutes) || 0)) };
}

export function parseStaffRoutes(data: unknown): StaffRoute[] {
  const payload = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const rows = Array.isArray(payload.routes) ? payload.routes : [];

  return rows.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const route = row as Record<string, unknown>;
    if (typeof route.id !== "string" || route.id === "") return [];

    const duties = Array.isArray(route.duties) ? route.duties : [];
    const starts = duties.flatMap((duty) => {
      const ms = toMs((duty as { started_at?: unknown } | null)?.started_at);
      return ms === null ? [] : [ms];
    });

    return [
      {
        id: route.id,
        points: (Array.isArray(route.points) ? route.points : []).flatMap((point) => {
          const parsed = parsePoint(point);
          return parsed ? [parsed] : [];
        }),
        stops: (Array.isArray(route.stops) ? route.stops : []).flatMap((stop) => {
          const parsed = parseStop(stop);
          return parsed ? [parsed] : [];
        }),
        distanceM: Math.max(0, Math.round(Number(route.distance_m) || 0)),
        firstDutyStartMs: starts.length > 0 ? Math.min(...starts) : null,
      },
    ];
  });
}

const EARTH_RADIUS_METERS = 6371000;

/** Distance on the ground between two points, in metres (haversine). */
export function metersBetween(a: LatLngTuple, b: LatLngTuple): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Moves smaller than this are GPS jitter while standing still (the API uses the same rule). */
const MIN_MOVE_METERS = 10;

export type RouteView = {
  path: LatLngTuple[];
  /** Where the staff member was at the chosen time; null before their first point. */
  position: LatLngTuple | null;
  stops: RouteStop[];
  distanceM: number;
};

/**
 * The route up to a time of day. `untilMs = null` means the whole day, where the
 * API's own distance is used.
 */
export function routeUntil(route: StaffRoute, untilMs: number | null): RouteView {
  if (untilMs === null) {
    const last = route.points[route.points.length - 1];
    return {
      path: route.points.map((point) => point.position),
      position: last ? last.position : null,
      stops: route.stops,
      distanceM: route.distanceM,
    };
  }

  const points = route.points.filter((point) => point.atMs <= untilMs);
  let distanceM = 0;
  let from = points[0]?.position;
  for (const point of points.slice(1)) {
    const leg = from ? metersBetween(from, point.position) : 0;
    if (leg >= MIN_MOVE_METERS) {
      distanceM += leg;
      from = point.position;
    }
  }

  return {
    path: points.map((point) => point.position),
    position: points.length > 0 ? points[points.length - 1].position : null,
    stops: route.stops.filter((stop) => stop.fromMs <= untilMs),
    distanceM: Math.round(distanceM),
  };
}

/** First and last moment the time slider covers, or null when no route has a point. */
export function routeTimeRange(routes: StaffRoute[]): { fromMs: number; toMs: number } | null {
  let fromMs = Infinity;
  let rangeToMs = -Infinity;
  for (const route of routes) {
    if (route.firstDutyStartMs !== null) fromMs = Math.min(fromMs, route.firstDutyStartMs);
    for (const point of route.points) {
      fromMs = Math.min(fromMs, point.atMs);
      rangeToMs = Math.max(rangeToMs, point.atMs);
    }
  }
  if (!Number.isFinite(fromMs) || !Number.isFinite(rangeToMs)) return null;
  return { fromMs: Math.min(fromMs, rangeToMs), toMs: rangeToMs };
}

export type NearestStaff = { id: string; meters: number };

/** The closest of the given staff positions to a point (a client's house), or null when there are none. */
export function nearestStaff(
  point: LatLngTuple,
  staff: { id: string; position: LatLngTuple }[],
): NearestStaff | null {
  let best: NearestStaff | null = null;
  for (const member of staff) {
    const meters = metersBetween(point, member.position);
    if (best === null || meters < best.meters) best = { id: member.id, meters };
  }
  return best;
}

/** "240 m" under a kilometre (to the nearest 10 m), otherwise "1.2 km". */
export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return "0 m";
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

/** Calendar date (YYYY-MM-DD) of a moment on the viewer's clock. */
export function toDateInputValue(ms: number): string {
  const date = new Date(ms);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}
