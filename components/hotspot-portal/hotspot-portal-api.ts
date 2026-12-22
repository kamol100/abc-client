import type { HotspotPortalVoucher } from "@/components/hotspot-portal/hotspot-portal-type";

const API_BASE = (process.env.NEXT_PUBLIC_API ?? "").replace(/\/$/, "");

type Envelope<T> = {
    success?: boolean;
    data?: T;
    /** Laravel's validation answer: field → messages. */
    errors?: Record<string, string[]>;
    error?: { message?: string; reason?: string | null; status?: string };
    message?: string;
};

export type PortalResult<T> = { ok: true; data: T } | { ok: false; message: string | null };

async function post<T>(path: string, body: Record<string, unknown>): Promise<PortalResult<T>> {
    try {
        const response = await fetch(`${API_BASE}/api/v1/public/${path}`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json", "X-Requested-With": "XMLHttpRequest" },
            body: JSON.stringify(body),
        });
        const result = (await response.json()) as Envelope<T>;
        if (response.ok && result.success !== false && result.data !== undefined) {
            return { ok: true, data: result.data };
        }

        const firstError = result.errors ? Object.values(result.errors)[0]?.[0] : undefined;
        return { ok: false, message: firstError ?? result.error?.reason ?? result.error?.message ?? result.message ?? null };
    } catch {
        return { ok: false, message: null };
    }
}

const host = () => window.location.hostname;

/** Asks whether the router will let this code in. */
export function checkHotspotCode(zoneId: string, code: string) {
    return post<HotspotPortalVoucher>(`hotspot/${encodeURIComponent(zoneId)}/code`, { host: host(), code });
}

/** Starts the bKash payment for a package; the answer holds the address to send the customer to. */
export function buyHotspotPackage(zoneId: string, body: { package_id: string; phone: string; callback: string; mac: string | null }) {
    return post<{ bkashURL?: string; paymentID?: string }>(`hotspot/${encodeURIComponent(zoneId)}/buy`, { host: host(), ...body });
}

export type HotspotPaidAnswer = {
    /** recorded: the voucher is made. processing: bKash has the money and staff will make it. */
    status: "recorded" | "processing";
    voucher: HotspotPortalVoucher | null;
};

const paidAnswers = new Map<string, Promise<PortalResult<HotspotPaidAnswer>>>();

/** Completes a payment the customer came back from. Asked once per page visit, however often React renders. */
export function completeHotspotPayment(paymentID: string) {
    const known = paidAnswers.get(paymentID);
    if (known) return known;

    const pending = post<HotspotPaidAnswer>("hotspot-paid", { paymentID }).then((result) => {
        if (!result.ok) paidAnswers.delete(paymentID);
        return result;
    });
    paidAnswers.set(paymentID, pending);

    return pending;
}

/**
 * Hands the code to the router: a form sent to the router's login address, as its own login page
 * would send it. The router lets the device in and takes the browser on.
 */
export function loginOnRouter(login: string, code: string, orig: string | null): void {
    const form = document.createElement("form");
    form.method = "post";
    form.action = login;
    for (const [name, value] of Object.entries({ username: code, password: "", dst: orig ?? "" })) {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = name;
        input.value = value;
        form.appendChild(input);
    }
    document.body.appendChild(form);
    form.submit();
}
