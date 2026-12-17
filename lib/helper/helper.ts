import { formatDistanceToNow } from "date-fns";
import { bn, enUS } from "date-fns/locale";
import { isBdMobile, normalizeBdMobile } from "@/lib/phone";

/**
 * Copies through a hidden text field: for pages without the Clipboard API (plain http).
 * An open dialog or drawer keeps focus inside itself, so the field goes inside it: a field
 * outside would lose focus at once and the browser would copy nothing.
 */
export function copyWithCommand(value: string): boolean {
    const previousFocus = document.activeElement;
    const field = document.createElement("textarea");
    field.value = value;
    field.readOnly = true;
    field.tabIndex = -1;
    field.setAttribute("aria-hidden", "true");
    field.className = "fixed left-0 top-0 opacity-0 pointer-events-none";
    const host =
        previousFocus instanceof HTMLElement
            ? previousFocus.closest<HTMLElement>('[role="dialog"], [role="alertdialog"]')
            : null;
    (host ?? document.body).appendChild(field);

    try {
        field.focus({ preventScroll: true });
        field.select();
        // Focus pulled away: the copy would take nothing, so do not claim it worked.
        if (document.activeElement !== field) return false;
        return document.execCommand("copy");
    } catch {
        return false;
    } finally {
        field.remove();
        if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
    }
}

export async function copyTextToClipboard(value: string): Promise<boolean> {
    if (window.isSecureContext && navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(value);
            return true;
        } catch {
            return copyWithCommand(value);
        }
    }

    return copyWithCommand(value);
}

export function groupBy<T>(items: T[], keyGetter: (item: T) => string): Record<string, T[]> {
    const result: Record<string, T[]> = {};
    for (const item of items) {
        const key = keyGetter(item);
        result[key] ??= [];
        result[key].push(item);
    }
    return result;
}

export function objectToQueryString(params: Record<string, unknown>): string {
    return Object.entries(params)
        .filter(([, value]) => value !== undefined && value !== null && value !== "")
        .map(([key, value]) => {
            if (Array.isArray(value)) {
                return value.length > 0 ? `${key}=[${value.join(",")}]` : "";
            }
            return `${key}=${value}`;
        })
        .filter(Boolean)
        .join("&");
}

export function chunk<T>(array: T[], size: number): T[][] {
    if (!array.length) return [];
    return [array.slice(0, size), ...chunk(array.slice(size), size)];
}

export function numberToArray(n: number): number[] {
    return Array.from({ length: n }, (_, i) => i + 1);
}

export function toNumber(value: number | string | null | undefined): number {
    if (value == null) return 0;
    const parsed = parseFloat(String(value));
    return isNaN(parsed) ? 0 : parsed;
}

export function formatMoney(
    value: number | string | null | undefined,
    minimumFractionDigits = 0,
): string {
    return new Intl.NumberFormat("en", { minimumFractionDigits }).format(toNumber(value));
}

const DATA_USAGE_UNITS = ["B", "KB", "MB", "GB", "TB", "PB"] as const;

/** Binary units (1024), matching MikroTik and Laravel file-size formatting. */
export function formatDataUsage(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes < 0) {
        return "—";
    }

    let value = bytes;
    let unitIndex = 0;
    while (value >= 1024 && unitIndex < DATA_USAGE_UNITS.length - 1) {
        value /= 1024;
        unitIndex += 1;
    }

    if (unitIndex === 0) {
        return `${Math.round(value)} B`;
    }

    const digits = value >= 100 ? 0 : value >= 10 ? 1 : 2;
    const rounded = Number(value.toFixed(digits));
    return `${rounded} ${DATA_USAGE_UNITS[unitIndex]}`;
}

export function toApiDateString(value: Date | string | null | undefined, format: "iso" | "dmy" = "iso"): string | null {
    if (!value) return null;

    if (value instanceof Date) {
        const year = value.getFullYear();
        const month = String(value.getMonth() + 1).padStart(2, "0");
        const day = String(value.getDate()).padStart(2, "0");

        return format === "dmy" ? `${day}-${month}-${year}` : `${year}-${month}-${day}`;
    }

    if (typeof value === "string") {
        if (value.includes("T")) return value.slice(0, 10);
        return value;
    }

    return null;
}

const padDatePart = (value: number): string => value.toString().padStart(2, "0");

function toLocalDateString(value: Date): string {
    const year = value.getFullYear();
    const month = padDatePart(value.getMonth() + 1);
    const day = padDatePart(value.getDate());
    return `${year}-${month}-${day}`;
}

export function normalizeDateOnlyInput(value: unknown): unknown {
    if (value === null || value === undefined || value === "") return undefined;
    if (value instanceof Date) return toLocalDateString(value);
    if (typeof value === "string") {
        const trimmed = value.trim();
        if (!trimmed) return undefined;
        if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;

        const parsed = new Date(trimmed);
        if (!Number.isNaN(parsed.getTime())) return toLocalDateString(parsed);
        return trimmed;
    }
    return value;
}

type InvoiceLineLike = {
    amount?: number | string | null;
    quantity?: number | string | null;
    discount?: number | string | null;
};

export type InvoiceTotals = {
    sub_total: number;
    line_total_discount: number;
    header_discount: number;
    total_discount: number;
    after_discount_amount: number;
};

export function calculateInvoiceTotals(
    lines: InvoiceLineLike[] = [],
    headerDiscount: number | string | null | undefined = 0,
): InvoiceTotals {
    const subTotal = lines.reduce(
        (sum, line) => sum + toNumber(line.amount) * toNumber(line.quantity || 1),
        0,
    );
    const lineTotalDiscount = lines.reduce(
        (sum, line) => sum + toNumber(line.discount),
        0,
    );
    const headerDiscountAmount = toNumber(headerDiscount);
    const totalDiscount = lineTotalDiscount + headerDiscountAmount;
    const afterDiscountAmount = subTotal - totalDiscount;

    return {
        sub_total: subTotal,
        line_total_discount: lineTotalDiscount,
        header_discount: headerDiscountAmount,
        total_discount: totalDiscount,
        after_discount_amount: afterDiscountAmount,
    };
}

interface ApiErrorShape {
    response?: {
        data?: {
            error?: {
                message?: string;
                error?: { message?: string };
            };
        };
    };
    error?: { message?: string };
    message?: string;
    code?: string;
}

export function cellIndex(rowIndex: number, pagination?: Pagination): number {
    const perPage = pagination?.per_page ?? 20;
    const currentPage = pagination?.current_page ?? 1;
    return (currentPage - 1) * perPage + rowIndex + 1;
}

export function formatKey(key: string): string {
    return key
        .split("_")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
}

export function isMenuFeatureLocked(
    state: string | null | undefined,
    disabledFeatures: string[] | undefined,
    feature?: string,
): boolean {
    return state === "expired" && Boolean(feature) && (disabledFeatures ?? []).includes(feature ?? "");
}

export function subscriptionErrorKey(code: string | undefined): string | null {
    if (code === "subscription_expired") return "subscription.expired_action";
    if (code === "feature_not_in_plan") return "subscription.feature_not_in_plan";
    // The demo tenant's plan: deletes and login, gateway and company changes are refused.
    if (code === "demo_restricted") return "demo.action_blocked";
    return null;
}

export function subscriptionDenialCode(response: unknown): "feature_not_in_plan" | "subscription_expired" | null {
    if (!response || typeof response !== "object" || !("code" in response)) return null;
    const code = response.code;
    if (code === "feature_not_in_plan" || code === "subscription_expired") return code;
    return null;
}

export function parseApiError(error: unknown): string | false {
    const err = error as ApiErrorShape;
    const subscriptionKey = subscriptionErrorKey(err?.code);
    if (subscriptionKey) return subscriptionKey;
    return (
        err?.response?.data?.error?.error?.message ??
        err?.response?.data?.error?.message ??
        err?.error?.message ??
        err?.message ??
        false
    );
}

/** Laravel's throttle body (`{ message }`, HTTP 429). */
export const TOO_MANY_ATTEMPTS = "Too Many Attempts.";

type KeyedApiError = { key: string; params: Record<string, unknown>; message: string | null };

/** A controller error that carries a translation key: `{ error: { message, message_key, params } }`. */
export function apiErrorKey(error: unknown): KeyedApiError | null {
    const err = error as { error?: Record<string, unknown> | null; message_key?: unknown; params?: unknown; message?: unknown } | null;
    const source = err?.error && typeof err.error === "object" && typeof err.error.message_key === "string" ? err.error : err;
    if (!source || typeof source.message_key !== "string" || source.message_key === "") return null;
    const params = source.params && typeof source.params === "object" ? (source.params as Record<string, unknown>) : {};
    return { key: source.message_key, params, message: typeof source.message === "string" ? source.message : null };
}

/** Laravel validation errors (`{ message, errors: { field: [..] } }`) as field → first message. */
export function serverFieldErrors(error: unknown): Record<string, string> {
    const err = error as { errors?: unknown; response?: { data?: { errors?: unknown } } } | null;
    const errors = err?.errors ?? err?.response?.data?.errors;
    if (!errors || typeof errors !== "object" || Array.isArray(errors)) return {};
    const result: Record<string, string> = {};
    Object.entries(errors as Record<string, unknown>).forEach(([field, messages]) => {
        const first = Array.isArray(messages) ? messages[0] : messages;
        if (typeof first === "string" && first !== "") result[field] = first;
    });
    return result;
}

/** The toast text of a failed request: a translated `message_key`, a friendly throttle text, else the API message. */
export function apiErrorText(
    error: unknown,
    t: (key: string, options?: Record<string, unknown>) => string,
    fallbackKey = "common.request_failed"
): string {
    const keyed = apiErrorKey(error);
    if (keyed) return t(keyed.key, { ...keyed.params, defaultValue: keyed.message ?? t(fallbackKey) });
    const message = parseApiError(error);
    if (message === TOO_MANY_ATTEMPTS) return t("common.too_many_attempts");
    return t(String(message || fallbackKey));
}

/**
 * Bangladesh mobile, typed in any common form (01…, +880…, 880…, with spaces or dashes).
 * See `normalizeBdMobile` in `@/lib/phone` for the saved form.
 */
export function isBangladeshMobile(value: string): boolean {
    return isBdMobile(normalizeBdMobile(value));
}

const HOSTNAME_LABEL = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?|xn--[a-z0-9-]+)$/i;

function isPlausibleHostname(hostname: string): boolean {
    if (!hostname || hostname.length > 253) return false;
    const root = hostname.replace(/\.$/, "");
    const parts = root.split(".");
    if (parts.length < 2) return false;
    return parts.every(
        (label) => label.length >= 1 && label.length <= 63 && HOSTNAME_LABEL.test(label),
    );
}

const ISPTIK_COM = "isptik.com";

function isIsptikComHost(hostname: string): boolean {
    const h = hostname.toLowerCase();
    return h === ISPTIK_COM || h.endsWith(`.${ISPTIK_COM}`);
}

/**
 * `http`/`https` only, hostname must be `isptik.com` or `*.isptik.com` (e.g. `https://test.isptik.com/`).
 * Callers should treat empty string as "no website" when the field is optional.
 */
export function isValidHttpDomainUrl(value: string): boolean {
    const t = value.trim();
    if (!t) return false;
    let u: URL;
    try {
        u = new URL(t);
    } catch {
        return false;
    }
    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    const host = u.hostname;
    if (!isPlausibleHostname(host)) return false;
    return isIsptikComHost(host);
}

export function hostnameHasTenantSubdomain(hostname: string | null | undefined): boolean {
    if (!hostname) return false;
    const host = hostname.toLowerCase().trim();
    if (host === "localhost" || /^127\.\d+\.\d+\.\d+$/.test(host)) return false;
    if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(host)) return false;

    const labels = host.split(".").filter(Boolean);
    if (labels.length < 3) return false;
    if (labels.length === 3 && labels[0] === "www") return false;
    return true;
}

export function getGeolocationErrorKey(error: unknown): string {
    if (error instanceof Error) {
        if (error.message.includes("secure connection")) {
            return "common.get_location_secure_context";
        }
        if (error.message.includes("not supported")) {
            return "common.get_location_unsupported";
        }
    }

    if (typeof error === "object" && error !== null && "code" in error) {
        switch ((error as GeolocationPositionError).code) {
            case 1:
                return "common.get_location_permission_denied";
            case 2:
                return "common.get_location_unavailable";
            case 3:
                return "common.get_location_timeout";
            default:
                break;
        }
    }

    return "common.get_location_error";
}

function readCurrentPosition(options: PositionOptions): Promise<GeolocationCoords> {
    return new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                resolve({
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude,
                });
            },
            reject,
            options
        );
    });
}

export type GeolocationCoords = { latitude: number; longitude: number };

function geolocationSupportError(): Error | null {
    if (typeof window === "undefined" || typeof navigator === "undefined" || !navigator.geolocation) {
        return new Error("Geolocation is not supported by your browser.");
    }

    if (!window.isSecureContext) {
        return new Error("Geolocation requires a secure connection (HTTPS).");
    }

    return null;
}

export function getHighAccuracyGeolocation(): Promise<GeolocationCoords> {
    const supportError = geolocationSupportError();
    if (supportError) {
        return Promise.reject(supportError);
    }

    return readCurrentPosition({
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
    });
}

export function getCurrentGeolocation(): Promise<GeolocationCoords> {
    const supportError = geolocationSupportError();
    if (supportError) {
        return Promise.reject(supportError);
    }

    const lowAccuracyOptions: PositionOptions = {
        enableHighAccuracy: false,
        timeout: 15000,
        maximumAge: 300000,
    };

    const highAccuracyOptions: PositionOptions = {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
    };

    return readCurrentPosition(highAccuracyOptions).catch((error) => {
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            ((error as GeolocationPositionError).code === 2 ||
                (error as GeolocationPositionError).code === 3)
        ) {
            return readCurrentPosition(lowAccuracyOptions);
        }
        return Promise.reject(error);
    });
}

export function resolveApiAssetUrl(value?: string | null): string | null {
    if (!value) return null;
    const trimmedValue = value.trim();
    if (!trimmedValue) return null;
    if (/^https?:\/\//i.test(trimmedValue)) return trimmedValue;

    const apiOrigin = (process.env.NEXT_PUBLIC_API ?? process.env.NEXTAPI_URL ?? "")
        .trim()
        .replace(/\/$/, "");

    if (!apiOrigin) return trimmedValue;

    return `${apiOrigin}${trimmedValue.startsWith("/") ? "" : "/"}${trimmedValue}`;
}

export function formatRelativeTime(date: string | Date, language: string): string {
    const value = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(value.getTime())) return "";

    return formatDistanceToNow(value, {
        addSuffix: true,
        locale: language.startsWith("bn") ? bn : enUS,
    });
}

export function resolveApiAssetUrlWithFallback(
    value: string | null | undefined,
    fallback: string
): string {
    return resolveApiAssetUrl(value) ?? fallback;
}
