"use client";

import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import MyButton from "@/components/my-button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { StaffLocationStatus } from "@/components/staff-locations/staff-location-data";

export type StaffPanelRow = {
  id: string;
  name: string;
  initials: string;
  color: string;
  /** Designation, or the role names when there is no designation. */
  subtitle: string | null;
  roles: string[];
  status: StaffLocationStatus;
  statusText: string;
};

type Props = {
  rows: StaffPanelRow[];
  selected: ReadonlySet<string>;
  loading: boolean;
  onToggle: (id: string, checked: boolean) => void;
  onSelectOnDuty: () => void;
  onClear: () => void;
  className?: string;
};

const STATUS_CLASS: Record<StaffLocationStatus, string> = {
  on_duty: "text-primary",
  no_signal: "text-amber-600 dark:text-amber-400",
  off_duty: "text-muted-foreground",
  not_today: "text-muted-foreground",
};

/**
 * The staff filter of the staff locations map: search, role chips and a
 * checkbox per tracked staff member. Ticked staff show on the map together.
 */
export default function StaffLocationsPanel({
  rows,
  selected,
  loading,
  onToggle,
  onSelectOnDuty,
  onClear,
  className,
}: Props) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<string | null>(null);

  const roles = useMemo(() => Array.from(new Set(rows.flatMap((row) => row.roles))).sort(), [rows]);
  const activeRole = role !== null && roles.includes(role) ? role : null;
  const query = search.trim().toLowerCase();
  const visible = rows.filter(
    (row) =>
      (activeRole === null || row.roles.includes(activeRole)) &&
      (query === "" || row.name.toLowerCase().includes(query)),
  );

  return (
    <aside className={cn("flex min-h-0 flex-col rounded-md border border-border bg-card", className)}>
      <div className="flex flex-col gap-2 border-b border-border p-3">
        <Input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("staff_location.search")}
          aria-label={t("staff_location.search")}
          className="h-9"
        />
        {roles.length > 1 ? (
          <div className="flex flex-wrap gap-1.5">
            <MyButton
              icon={false}
              size="sm"
              variant={activeRole === null ? "default" : "outline"}
              aria-pressed={activeRole === null}
              onClick={() => setRole(null)}
            >
              {t("staff_location.all_roles")}
            </MyButton>
            {roles.map((name) => (
              <MyButton
                key={name}
                icon={false}
                size="sm"
                variant={activeRole === name ? "default" : "outline"}
                aria-pressed={activeRole === name}
                onClick={() => setRole(name)}
              >
                {name}
              </MyButton>
            ))}
          </div>
        ) : null}
        <div className="flex items-center justify-between">
          <MyButton icon={false} size="sm" variant="link" className="h-auto p-0" onClick={onSelectOnDuty}>
            {t("staff_location.select_on_duty")}
          </MyButton>
          <MyButton icon={false} size="sm" variant="link" className="h-auto p-0" onClick={onClear}>
            {t("staff_location.clear")}
          </MyButton>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
        {loading ? (
          <div className="flex flex-col gap-2 p-1.5" aria-label={t("staff_location.loading")}>
            {[0, 1, 2, 3].map((item) => (
              <Skeleton key={item} className="h-12 w-full" />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <p className="p-3 text-sm text-muted-foreground">
            {t(rows.length === 0 ? "staff_location.empty" : "staff_location.no_match")}
          </p>
        ) : (
          <ul className="flex flex-col">
            {visible.map((row) => (
              <li key={row.id}>
                <label className="flex cursor-pointer items-center gap-2.5 rounded-md p-2 hover:bg-muted/60">
                  <Checkbox
                    checked={selected.has(row.id)}
                    onCheckedChange={(checked) => onToggle(row.id, checked === true)}
                    aria-label={row.name}
                  />
                  <StaffAvatar color={row.color} initials={row.initials} muted={row.status === "off_duty" || row.status === "not_today"} />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-medium">{row.name}</span>
                    {/* One line, so a phone note never changes the row height; the full text on hover. */}
                    <span className="truncate text-xs text-muted-foreground" title={row.statusText}>
                      {row.subtitle ? `${row.subtitle} · ` : ""}
                      <span className={STATUS_CLASS[row.status]}>{row.statusText}</span>
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}

/**
 * Initials on the staff member's own colour. The colour is one of a fixed
 * palette picked per staff member, so it is drawn as an SVG fill, not a class.
 */
function StaffAvatar({ color, initials, muted }: { color: string; initials: string; muted: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8 shrink-0", muted && "opacity-50")} aria-hidden="true">
      <circle cx="16" cy="16" r="16" fill={color} />
      <text x="16" y="20" textAnchor="middle" fontSize="11" fontWeight="600" fill="#ffffff">
        {initials}
      </text>
    </svg>
  );
}
