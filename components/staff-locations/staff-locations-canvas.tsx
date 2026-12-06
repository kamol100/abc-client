"use client";

import "leaflet/dist/leaflet.css";

import * as L from "leaflet";
import type { LatLngTuple } from "leaflet";
import { useEffect, useRef, useState } from "react";
import { CircleMarker, MapContainer, Marker, Polyline, Popup, TileLayer, Tooltip, useMap } from "react-leaflet";
import { useTranslation } from "react-i18next";
import ClientViewLink from "@/components/clients/view-mode/client-view-link";
import MyButton from "@/components/my-button";
import { cn } from "@/lib/utils";

export type StaffMarkerStatus = "on_duty" | "no_signal" | "off_duty" | "history";

export type StaffMarker = {
  id: string;
  name: string;
  initials: string;
  color: string;
  position: LatLngTuple;
  status: StaffMarkerStatus;
  /** Second line of the popup: designation and phone. */
  subtitle: string | null;
  statusText: string;
  details: { label: string; value: string }[];
};

export type StaffRouteLine = {
  id: string;
  color: string;
  path: LatLngTuple[];
  stops: { key: string; position: LatLngTuple; label: string }[];
};

export type ClientMarker = {
  key: string;
  /** Client id for the link to the client view; null when the viewer may not open clients. */
  linkId: string | null;
  name: string;
  active: boolean;
  position: LatLngTuple;
  address: string | null;
  phone: string | null;
  nearestText: string;
};

type Props = {
  staff: StaffMarker[];
  routes: StaffRouteLine[];
  clients: ClientMarker[];
  center: LatLngTuple;
  officeName: string;
  /** Changes when the map should frame the staff again (selection or date changed). */
  fitKey: string;
  routeShown: boolean;
  onToggleRoute: () => void;
  className?: string;
};

const OFF_DUTY_COLOR = "#6b7280";
const NO_SIGNAL_COLOR = "#d97706";
const HEX_COLOR = /^#[0-9a-f]{3,8}$/i;
const iconCache = new Map<string, L.DivIcon>();

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Staff marker: initials on a circle in the staff member's colour, first name
 * under it. Off duty is grey with a dashed edge; no signal adds a warning dot.
 * The colours are set inline because each staff member has their own (a
 * Leaflet HTML string, not JSX), as on the device markers of the client map.
 */
function staffIcon(marker: StaffMarker): L.DivIcon {
  const color = marker.status === "off_duty" || !HEX_COLOR.test(marker.color) ? OFF_DUTY_COLOR : marker.color;
  const firstName = marker.name.trim().split(/\s+/)[0] ?? "";
  const key = `${color}|${marker.status}|${marker.initials}|${firstName}`;
  const cached = iconCache.get(key);
  if (cached) return cached;

  const edge = marker.status === "off_duty" ? "border-dashed" : "border-solid";
  const warning =
    marker.status === "no_signal"
      ? `<span class="absolute -right-1.5 -top-1.5 flex size-4 items-center justify-center rounded-full border border-white text-[10px] font-bold leading-none text-white" style="background-color:${NO_SIGNAL_COLOR}">!</span>`
      : "";
  const icon = L.divIcon({
    className: "",
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
    html: `<div class="relative flex size-9 items-center justify-center rounded-full border-[3px] ${edge} border-white text-[11px] font-bold text-white shadow-md" style="background-color:${color}">
      ${escapeHtml(marker.initials)}${warning}
      <span class="absolute left-1/2 top-full mt-0.5 -translate-x-1/2 whitespace-nowrap rounded border border-black/10 bg-white px-1.5 text-[11px] font-semibold leading-4 text-neutral-900 shadow-sm">${escapeHtml(firstName)}</span>
    </div>`,
  });
  iconCache.set(key, icon);
  return icon;
}

/** Frames the selected staff when `fitKey` changes, not on every position update. */
function FitToStaff({ fitKey, positions, center }: { fitKey: string; positions: LatLngTuple[]; center: LatLngTuple }) {
  const map = useMap();
  const latest = useRef({ positions, center });
  latest.current = { positions, center };

  useEffect(() => {
    const { positions: points, center: office } = latest.current;
    if (points.length === 0) {
      map.setView(office, 14);
      return;
    }
    map.fitBounds(L.latLngBounds([...points, office]), { padding: [56, 56], maxZoom: 16 });
  }, [fitKey, map]);

  return null;
}

/** Leaflet only measures itself on window resize: redraw when the box changes (full screen, panel resize). */
function FollowContainerSize() {
  const map = useMap();

  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);

  return null;
}

export default function StaffLocationsCanvas({
  staff,
  routes,
  clients,
  center,
  officeName,
  fitKey,
  routeShown,
  onToggleRoute,
  className,
}: Props) {
  const { t } = useTranslation();
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    setMapReady(true);
  }, []);

  return (
    <MapContainer
      center={center}
      zoom={14}
      scrollWheelZoom
      className={cn("min-h-[420px] w-full flex-1 rounded-md border border-border", className)}
    >
      {mapReady && (
        <>
          <TileLayer
            attribution={t("map_common.tile_attribution")}
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FollowContainerSize />
          <FitToStaff fitKey={fitKey} positions={staff.map((marker) => marker.position)} center={center} />

          <CircleMarker center={center} radius={9} pathOptions={{ color: "#111827", fillColor: "#111827", fillOpacity: 1 }}>
            <Tooltip direction="top">{officeName}</Tooltip>
          </CircleMarker>

          {clients.map((client) => (
            <CircleMarker
              key={client.key}
              center={client.position}
              radius={6}
              pathOptions={{
                color: "#ffffff",
                weight: 2,
                fillColor: client.active ? "#16a34a" : "#6b7280",
                fillOpacity: 1,
              }}
            >
              <Popup>
                <div className="space-y-1 text-sm">
                  <div className="font-semibold">
                    {client.linkId ? (
                      <ClientViewLink clientId={client.linkId} className="!text-primary underline-offset-2 hover:underline">
                        {client.name}
                      </ClientViewLink>
                    ) : (
                      client.name
                    )}
                  </div>
                  <div>{t(client.active ? "client_map.status.active" : "client_map.status.inactive")}</div>
                  {client.address ? <div>{client.address}</div> : null}
                  {client.phone ? <div>{client.phone}</div> : null}
                  <div>
                    {t("staff_location.client.nearest")}: {client.nearestText}
                  </div>
                </div>
              </Popup>
            </CircleMarker>
          ))}

          {routes.map((route) => (
            <Polyline
              key={`route-${route.id}`}
              positions={route.path}
              pathOptions={{ color: route.color, weight: 4, opacity: 0.85 }}
            />
          ))}
          {routes.flatMap((route) =>
            route.stops.map((stop) => (
              <CircleMarker
                key={stop.key}
                center={stop.position}
                radius={6}
                pathOptions={{ color: route.color, weight: 3, fillColor: "#ffffff", fillOpacity: 1 }}
              >
                <Tooltip direction="top">{stop.label}</Tooltip>
              </CircleMarker>
            )),
          )}

          {staff.map((marker) => (
            <Marker key={marker.id} position={marker.position} icon={staffIcon(marker)} zIndexOffset={1000}>
              <Popup>
                <div className="min-w-48 space-y-2 text-sm">
                  <div>
                    <div className="font-semibold">{marker.name}</div>
                    {marker.subtitle ? <div className="text-xs opacity-70">{marker.subtitle}</div> : null}
                  </div>
                  <div className="font-medium">{marker.statusText}</div>
                  {marker.details.length > 0 ? (
                    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
                      {marker.details.map((detail) => (
                        <div key={detail.label} className="contents">
                          <dt className="opacity-70">{detail.label}</dt>
                          <dd className="m-0 tabular-nums">{detail.value}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                  <MyButton icon={false} size="sm" variant="outline" className="w-full" onClick={onToggleRoute}>
                    {t(routeShown ? "staff_location.popup.hide_route" : "staff_location.popup.show_route")}
                  </MyButton>
                </div>
              </Popup>
            </Marker>
          ))}
        </>
      )}
    </MapContainer>
  );
}
