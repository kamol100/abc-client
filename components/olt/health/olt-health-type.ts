import type { MonitorState, MonitorVia } from "@/components/monitoring/monitoring-type";
import type { OnuDataFreshness } from "@/components/onu/onu-freshness";

// GET /olts/{id}/health?range=24h|7d|30d (OltHealthReport). `olt.id` is the device uuid.

export type HealthRange = "24h" | "7d" | "30d";
export type HealthLevel = "optimal" | "normal" | "high";
export type HealthMetric = "cpu_pct" | "memory_pct" | "chassis_temp_c";
export type TrendMetric = HealthMetric | "onus_online";

export interface HealthReading {
    value: number | null;
    level: HealthLevel | null;
}

export interface PonPortHealth {
    id: number;
    port_index: number;
    name: string;
    type: "GPON" | "EPON" | null;
    oper_state: string | null;
    onu_total: number;
    onu_online: number;
    capacity: number;
    /** override = the OLT's own setting, type = GPON/EPON default, fallback = type unknown (EPON default). */
    capacity_source: "override" | "type" | "fallback";
    temperature_c: number | null;
}

export interface HealthTrendPoint {
    at: string;
    cpu_pct: number | null;
    memory_pct: number | null;
    chassis_temp_c: number | null;
    onus_online: number | null;
    onus_total: number | null;
}

export interface OltHealth {
    olt: {
        id: string;
        name: string;
        device_ip: string | null;
        vendor: string | null;
        model: string | null;
        network: { name: string } | null;
        zone: { name: string } | null;
        monitor_enabled: boolean;
        monitor_state: MonitorState;
        monitor_via?: MonitorVia | null;
        last_checked_at: string | null;
    };
    onu_data: OnuDataFreshness & { stale_after_minutes: number };
    access: {
        configured: boolean;
        last_poll_at: string | null;
        last_poll_ok_at: string | null;
        last_poll_failed: boolean;
        last_poll_error_key: string | null;
        /** Only for users with olts.access-settings. */
        snmp_endpoint?: string;
    };
    health: {
        sampled_at: string | null;
        /** Older than the ONU data's stale limit (or no reading yet). */
        stale: boolean;
        cpu_pct: HealthReading;
        memory_pct: HealthReading;
        chassis_temp_c: HealthReading;
        optic_temp_max_c: number | null;
        uptime_seconds: number | null;
        levels: Record<HealthMetric, { optimal: number; high: number }>;
    };
    onus: {
        total: number;
        online: number;
        /** dying gasp: the ONU lost power */
        power_off: number;
        /** LOS: the fibre signal is lost */
        wire_down: number;
        /** offline + unknown */
        offline: number;
        issues: number;
    };
    pon: {
        capacity_override: number | null;
        capacity_defaults: Record<string, number>;
        ports: PonPortHealth[];
        totals: { ports: number; capacity: number; registered: number; online: number };
    };
    trend: { range: HealthRange; points: HealthTrendPoint[] };
}
