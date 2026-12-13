"use client";

import dynamic from "next/dynamic";
import { keepPreviousData } from "@tanstack/react-query";
import { Loader2, Maximize, Route, Users, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { PortalLayerProvider, type PortalLayer } from "@/components/controls/portal-layer";
import DatePicker, { type DatePickerValue } from "@/components/form/DatePicker";
import MyButton from "@/components/my-button";
import { Skeleton } from "@/components/ui/skeleton";
import { usePermissions, useSettings } from "@/context/app-provider";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import { useFullscreen } from "@/hooks/use-fullscreen";
import { cn } from "@/lib/utils";
import { parseClientMapData } from "@/components/maps/client-map-data";
import { getSettingString, normalizeStatus, resolveMapCenter, toLatLngTuple } from "@/components/maps/map-geo";
import type { ClientMapClient } from "@/components/maps/maps-type";
import {
  formatDistance,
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
  toDateInputValue,
  type StaffLocationRow,
  type StaffLocationStatus,
} from "@/components/staff-locations/staff-location-data";
import StaffLocationsPanel, { type StaffPanelRow } from "@/components/staff-locations/staff-locations-panel";
import type {
  ClientMarker,
  StaffMarker,
  StaffRouteLine,
} from "@/components/staff-locations/staff-locations-canvas";

const StaffLocationsCanvas = dynamic(() => import("@/components/staff-locations/staff-locations-canvas"), {
  ssr: false,
  loading: () => <Skeleton className="min-h-[420px] w-full flex-1 rounded-md border border-border" />,
});

/** The screen's own clock: status texts ("updated 12 s ago") move without waiting for the next poll. */
const CLOCK_TICK_MS = 5000;
const SLIDER_STEP_MS = 60_000;
const CLIENTS_STALE_MS = 5 * 60_000;
/** Above Leaflet's panes and controls (z-index up to 1000) in the map box. */
const MAP_POPOVER_LAYER = "z-[1100]";

/** A calendar day (YYYY-MM-DD) as a local Date, for the date picker. */
function dayToDate(day: string): Date {
  const [year, month, dayOfMonth] = day.split("-").map(Number);
  return new Date(year, month - 1, dayOfMonth);
}

function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

export default function StaffLocations() {
  const { t, i18n } = useTranslation();
  const { settings } = useSettings();
  const { hasPermission } = usePermissions();
  const canSeeClients = hasPermission("clients.map");
  const canOpenClient = hasPermission("clients.show");

  /** null until the viewer picks: everyone on duty is shown. */
  const [picked, setPicked] = useState<string[] | null>(null);
  const [showClients, setShowClients] = useState(true);
  const [showRoute, setShowRoute] = useState(false);
  /** Route history date (YYYY-MM-DD); empty = today. */
  const [date, setDate] = useState("");
  /** Route history time of day (ms); null = the end of the day's route (live, for today). */
  const [viewTime, setViewTime] = useState<number | null>(null);

  const clock = useNow();
  const fullscreen = useFullscreen<HTMLDivElement>();
  // Popovers (the route date calendar) open inside the map box: it may be in full screen, where body is not shown.
  const [mapBox, setMapBox] = useState<HTMLDivElement | null>(null);
  const fullscreenRef = fullscreen.ref;
  const mapBoxRef = useCallback(
    (element: HTMLDivElement | null) => {
      fullscreenRef.current = element;
      setMapBox(element);
    },
    [fullscreenRef],
  );
  const portalLayer = useMemo<PortalLayer>(() => ({ container: mapBox, className: MAP_POPOVER_LAYER }), [mapBox]);

  const { data, isLoading, isError, dataUpdatedAt } = useApiQuery<ApiResponse<unknown>>({
    queryKey: ["staff-locations"],
    url: "staff-locations",
    pagination: false,
    refetchInterval: (query) => parseStaffLocations(query.state.data?.data).intervalSeconds * 1000,
    refetchIntervalInBackground: false,
  });
  const list = useMemo(() => parseStaffLocations(data?.data), [data?.data]);
  // The server's clock decides what is stale, so a wrong clock on this computer does not.
  const clockOffset = list.serverTimeMs !== null && dataUpdatedAt > 0 ? list.serverTimeMs - dataUpdatedAt : 0;
  const nowMs = clock + clockOffset;

  const timeFormat = useMemo(
    () => new Intl.DateTimeFormat(i18n.language, { hour: "numeric", minute: "2-digit" }),
    [i18n.language],
  );
  const formatTime = useCallback((ms: number) => timeFormat.format(new Date(ms)), [timeFormat]);

  const dutyText = useCallback(
    (row: StaffLocationRow, status: StaffLocationStatus): string => {
      const locatedMs = row.located_at ? Date.parse(row.located_at) : NaN;
      if (status === "on_duty") {
        const seconds = Math.max(0, Math.round((nowMs - locatedMs) / 1000));
        return seconds < 60
          ? t("staff_location.status.on_duty_seconds", { n: seconds })
          : t("staff_location.status.on_duty_minutes", { n: Math.round(seconds / 60) });
      }
      if (status === "no_signal") {
        return Number.isFinite(locatedMs)
          ? t("staff_location.status.no_signal", { n: Math.max(1, Math.round((nowMs - locatedMs) / 60_000)) })
          : t("staff_location.status.waiting");
      }
      if (status === "off_duty") {
        const endedMs = row.duty?.ended_at ? Date.parse(row.duty.ended_at) : NaN;
        return Number.isFinite(endedMs)
          ? t("staff_location.status.off_duty", { time: formatTime(endedMs) })
          : t("staff_location.status.off_duty_plain");
      }
      return t("staff_location.status.not_today");
    },
    [formatTime, nowMs, t],
  );

  /** The duty status, then what the phone reported and a rough position, on one line. */
  const statusText = useCallback(
    (row: StaffLocationRow, status: StaffLocationStatus): string => {
      const problem = phoneProblem(row);
      const rough = status === "on_duty" || status === "no_signal" ? roughAccuracy(row) : null;
      return [
        dutyText(row, status),
        problem ? t(`staff_location.phone.${problem}`) : null,
        rough !== null ? t("staff_location.phone.rough", { distance: formatDistance(rough) }) : null,
      ]
        .filter(Boolean)
        .join(" · ");
    },
    [dutyText, t],
  );

  const staffRows = useMemo(
    () =>
      list.staff.map((row, index) => {
        const status = staffStatus(row, nowMs, list.staleAfterSeconds);
        return { row, status, color: staffColor(index), initials: staffInitials(row.name) };
      }),
    [list.staff, list.staleAfterSeconds, nowMs],
  );

  const onDutyIds = useMemo(
    () => staffRows.filter((item) => item.status === "on_duty" || item.status === "no_signal").map((item) => item.row.id),
    [staffRows],
  );
  const selectedIds = useMemo(() => {
    const known = new Set(staffRows.map((item) => item.row.id));
    return (picked ?? onDutyIds).filter((id) => known.has(id));
  }, [onDutyIds, picked, staffRows]);
  const selected = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedKey = selectedIds.join(",");

  // ─── Route history ────────────────────────────────────────────────
  const routesUrl = useMemo(() => {
    const query = selectedIds.map((id) => `staff[]=${encodeURIComponent(id)}`);
    if (date) query.push(`date=${date}`);
    return `staff-location-routes?${query.join("&")}`;
  }, [date, selectedIds]);
  const routesEnabled = showRoute && selectedIds.length > 0;
  const routesQuery = useApiQuery<ApiResponse<unknown>>({
    queryKey: ["staff-location-routes", date, selectedKey],
    url: routesUrl,
    pagination: false,
    enabled: routesEnabled,
    placeholderData: keepPreviousData,
    refetchInterval: date === "" ? list.intervalSeconds * 1000 : false,
    refetchIntervalInBackground: false,
  });
  const routes = useMemo(
    () => (routesEnabled ? parseStaffRoutes(routesQuery.data?.data) : []),
    [routesEnabled, routesQuery.data?.data],
  );
  const timeRange = useMemo(() => routeTimeRange(routes), [routes]);
  const isLive = date === "" && viewTime === null;
  /** Markers come from the route, not the live list, when a past day or an earlier time is shown. */
  const historyView = showRoute && !isLive;

  const routeViews = useMemo(
    () => new Map(routes.map((route) => [route.id, routeUntil(route, viewTime)])),
    [routes, viewTime],
  );

  // ─── Clients ──────────────────────────────────────────────────────
  const clientsEnabled = canSeeClients && showClients;
  const clientsQuery = useApiQuery<ApiResponse<unknown>>({
    queryKey: ["client-maps"],
    url: "client-maps",
    pagination: false,
    enabled: clientsEnabled,
    staleTime: CLIENTS_STALE_MS,
  });
  const mapClients = useMemo(() => {
    if (!clientsEnabled) return [];
    const parsed = parseClientMapData(clientsQuery.data?.data);
    return [...parsed.devices.flatMap((device) => device.client), ...parsed.clients];
  }, [clientsEnabled, clientsQuery.data?.data]);

  // ─── What the map draws ───────────────────────────────────────────
  const staffMarkers = useMemo<StaffMarker[]>(() => {
    return staffRows.flatMap(({ row, status, color, initials }) => {
      if (!selected.has(row.id)) return [];
      const view = routeViews.get(row.id);
      const position = historyView ? (view?.position ?? null) : staffPosition(row);
      if (!position || (!historyView && status === "not_today")) return [];

      const details: StaffMarker["details"] = [];
      const startedMs = row.duty && !historyView ? Date.parse(row.duty.started_at) : NaN;
      if (Number.isFinite(startedMs)) {
        details.push({ label: t("staff_location.popup.duty_started"), value: formatTime(startedMs) });
      }
      if (view) {
        details.push({ label: t("staff_location.popup.travelled"), value: formatDistance(view.distanceM) });
        details.push({ label: t("staff_location.popup.stops"), value: String(view.stops.length) });
      }

      return [
        {
          id: row.id,
          name: row.name,
          initials,
          color,
          position,
          status: historyView ? "history" : status === "not_today" ? "off_duty" : status,
          subtitle: [row.designation, row.phone].filter(Boolean).join(" · ") || null,
          statusText: historyView
            ? t("staff_location.popup.position_at", {
                time: viewTime !== null ? formatTime(viewTime) : t("staff_location.end_of_day"),
              })
            : statusText(row, status),
          details,
        },
      ];
    });
  }, [formatTime, historyView, routeViews, selected, staffRows, statusText, t, viewTime]);

  const routeLines = useMemo<StaffRouteLine[]>(() => {
    if (!showRoute) return [];
    return staffRows.flatMap(({ row, color }) => {
      const view = routeViews.get(row.id);
      if (!view || !selected.has(row.id) || view.path.length < 2) return [];
      return [
        {
          id: row.id,
          color,
          path: view.path,
          stops: view.stops.map((stop) => ({
            key: `${row.id}-${stop.fromMs}`,
            position: stop.position,
            label: t("staff_location.stop", { name: row.name, n: stop.minutes, time: formatTime(stop.fromMs) }),
          })),
        },
      ];
    });
  }, [formatTime, routeViews, selected, showRoute, staffRows, t]);

  const clientMarkers = useMemo<ClientMarker[]>(() => {
    const nearby = staffMarkers
      .filter((marker) => marker.status !== "off_duty")
      .map((marker) => ({ id: marker.id, position: marker.position, name: marker.name }));
    return mapClients.flatMap((client: ClientMapClient, index) => {
      const position = toLatLngTuple(client.location);
      if (!position) return [];
      const nearest = nearestStaff(position, nearby);
      const nearestName = nearest ? nearby.find((member) => member.id === nearest.id)?.name : null;
      const id = client.id !== undefined ? String(client.id) : null;
      return [
        {
          key: `client-${id ?? "x"}-${index}`,
          linkId: canOpenClient && id && client.info?.name ? id : null,
          name: client.info?.name ?? t("map_common.not_available"),
          active: normalizeStatus(client.info?.status ?? client.status) === "active",
          position,
          address: client.info?.address ?? null,
          phone: client.info?.phone ?? null,
          nearestText:
            nearest && nearestName
              ? t("staff_location.client.nearest_value", { name: nearestName, distance: formatDistance(nearest.meters) })
              : t("staff_location.client.none"),
        },
      ];
    });
  }, [canOpenClient, mapClients, staffMarkers, t]);

  const panelRows = useMemo<StaffPanelRow[]>(
    () =>
      staffRows.map(({ row, status, color, initials }) => ({
        id: row.id,
        name: row.name,
        initials,
        color,
        subtitle: row.designation || row.roles.join(", ") || null,
        roles: row.roles,
        status,
        statusText: statusText(row, status),
      })),
    [staffRows, statusText],
  );

  const center = useMemo(() => resolveMapCenter(settings.lat, settings.lon), [settings.lat, settings.lon]);
  const officeName =
    getSettingString(settings, ["company_name", "company", "name"]) ?? t("staff_location.office");
  const todayValue = toDateInputValue(nowMs);

  // The route date picker shows today while the date is live ("").
  const dateForm = useForm<{ route_date: Date | null }>({ defaultValues: { route_date: dayToDate(todayValue) } });
  const { setValue: setDateField } = dateForm;
  useEffect(() => {
    setDateField("route_date", dayToDate(date || todayValue));
  }, [date, setDateField, todayValue]);
  const pickDate = useCallback(
    (value: DatePickerValue) => {
      const picked = value instanceof Date ? toDateInputValue(value.getTime()) : "";
      setDate(picked === "" || picked >= todayValue ? "" : picked);
      setViewTime(null);
    },
    [todayValue],
  );

  const toggleRoute = useCallback(() => {
    setShowRoute((shown) => !shown);
    setDate("");
    setViewTime(null);
  }, []);

  const sliderMax = timeRange?.toMs ?? 0;
  const sliderMin = timeRange?.fromMs ?? 0;
  const sliderValue = viewTime !== null ? Math.min(Math.max(viewTime, sliderMin), sliderMax) : sliderMax;
  const timeLabel = !timeRange
    ? t("staff_location.no_route")
    : isLive
      ? t("staff_location.live_at", { time: formatTime(nowMs) })
      : formatTime(viewTime ?? sliderMax);

  const busy = isLoading || (routesEnabled && routesQuery.isLoading) || (clientsEnabled && clientsQuery.isLoading);

  /** Clients and route history switches: in the header, and on the map while it is full screen (compact: icons only on phones). */
  const layerButtons = (compact: boolean) => (
    <>
      {canSeeClients ? (
        <MyButton
          icon={false}
          size="sm"
          variant={showClients ? "default" : "outline"}
          aria-pressed={showClients}
          aria-label={compact ? t("staff_location.clients") : undefined}
          onClick={() => setShowClients((shown) => !shown)}
        >
          <Users aria-hidden />
          <span className={cn(compact && "hidden sm:inline")}>{t("staff_location.clients")}</span>
        </MyButton>
      ) : null}
      <MyButton
        icon={false}
        size="sm"
        variant={showRoute ? "default" : "outline"}
        aria-pressed={showRoute}
        aria-label={compact ? t("staff_location.route_history") : undefined}
        onClick={toggleRoute}
      >
        <Route aria-hidden />
        <span className={cn(compact && "hidden sm:inline")}>{t("staff_location.route_history")}</span>
      </MyButton>
    </>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {t("staff_location.summary", { onDuty: onDutyIds.length, shown: staffMarkers.length })}
        </p>
        <div className="flex flex-wrap items-center gap-2">{layerButtons(false)}</div>
      </div>

      {isError ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {t("staff_location.error.load_failed")}
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-3 lg:grid-cols-[18rem_minmax(0,1fr)] lg:grid-rows-1">
          <StaffLocationsPanel
            rows={panelRows}
            selected={selected}
            loading={isLoading}
            onToggle={(id, checked) =>
              setPicked(checked ? [...selectedIds, id] : selectedIds.filter((item) => item !== id))
            }
            onSelectOnDuty={() => setPicked(null)}
            onClear={() => setPicked([])}
            className="max-h-64 lg:max-h-none"
          />

          {/* isolate: keeps Leaflet's z-index 400-1000 layers inside the map, under the mobile menu and navbar.
              Full screen: the browser's own (Escape exits), or covering the window where the browser has none. */}
          <PortalLayerProvider value={portalLayer}>
            <div
              ref={mapBoxRef}
              className={cn(
                "relative isolate flex min-h-[420px] flex-col",
                fullscreen.active && "bg-background",
                fullscreen.overlay && "fixed inset-0 z-[100]",
              )}
            >
              <StaffLocationsCanvas
                className={cn(fullscreen.active && "rounded-none border-0")}
                staff={staffMarkers}
                routes={routeLines}
                clients={clientMarkers}
                center={center}
                officeName={officeName}
                fitKey={`${selectedKey}|${date}|${showRoute && !isLive ? "history" : "live"}`}
                routeShown={showRoute}
                onToggleRoute={toggleRoute}
              />

              {showRoute ? (
                <div className="absolute inset-x-3 bottom-3 z-[1000] mx-auto flex max-w-xl flex-wrap items-center gap-2 rounded-md border border-border bg-card p-2 shadow-md">
                  <FormProvider {...dateForm}>
                    <DatePicker
                      name="route_date"
                      className="w-36"
                      clearable={false}
                      disabledDays={{ after: dayToDate(todayValue) }}
                      onValueChange={pickDate}
                    />
                  </FormProvider>
                  <input
                    type="range"
                    min={sliderMin}
                    max={sliderMax}
                    step={SLIDER_STEP_MS}
                    value={sliderValue}
                    disabled={!timeRange || sliderMax <= sliderMin}
                    onChange={(event) => {
                      const value = Number(event.target.value);
                      setViewTime(value >= sliderMax ? null : value);
                    }}
                    aria-label={t("staff_location.time")}
                    className="h-8 min-w-24 flex-1 accent-primary"
                  />
                  <span className={cn("min-w-24 text-right text-xs font-semibold tabular-nums", isLive && timeRange && "text-primary")}>
                    {timeLabel}
                  </span>
                  <MyButton
                    icon={false}
                    size="sm"
                    variant="outline"
                    className={cn(isLive && "invisible")}
                    onClick={() => {
                      setDate("");
                      setViewTime(null);
                    }}
                  >
                    {t("staff_location.back_to_live")}
                  </MyButton>
                </div>
              ) : null}

              <div className="absolute right-3 top-3 z-[1000] flex items-center gap-2">
                {/* Fixed slot: the buttons next to it do not move while data loads. */}
                <div
                  role="status"
                  className={cn(
                    "pointer-events-none rounded-md border border-border bg-card p-1.5 shadow-sm",
                    !busy && "invisible",
                  )}
                >
                  <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden />
                  <span className="sr-only">{busy ? t("staff_location.loading") : ""}</span>
                </div>
                {fullscreen.active ? layerButtons(true) : null}
                {fullscreen.active ? (
                  <MyButton
                    icon={false}
                    size="sm"
                    variant="outline"
                    className="w-8 px-0"
                    aria-label={t("staff_location.exit_fullscreen")}
                    onClick={fullscreen.exit}
                  >
                    <X aria-hidden />
                  </MyButton>
                ) : (
                  <MyButton
                    icon={false}
                    size="sm"
                    variant="outline"
                    className="w-8 px-0"
                    aria-label={t("staff_location.fullscreen")}
                    tooltip={t("staff_location.fullscreen")}
                    onClick={fullscreen.enter}
                  >
                    <Maximize aria-hidden />
                  </MyButton>
                )}
              </div>
            </div>
          </PortalLayerProvider>
        </div>
      )}
    </div>
  );
}
