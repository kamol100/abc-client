/**
 * Login page support: the help window at the bottom right of the staff login page (/admin),
 * set up by the platform under Support inbox → Login page support.
 */
import { useCallback, useEffect, useState } from "react";

export type LocalText = { en: string; bn: string };

export interface WhatsAppContact {
    id: string;
    label: LocalText;
    number: string;
    enabled: boolean;
}

export interface IssueType {
    id: string;
    name: LocalText;
    ticket: boolean;
    chat: boolean;
}

/** The whole setting, as the platform edits it (GET/PUT platform-support-admin/login-support). */
export interface LoginSupportConfig {
    enabled: boolean;
    /** Already open when the login page loads (wide screens; phones keep the button). */
    open_by_default: boolean;
    title: LocalText;
    welcome: LocalText;
    hours: LocalText;
    contacts: WhatsAppContact[];
    tickets_enabled: boolean;
    chat_enabled: boolean;
    chat_greeting: LocalText;
    types: IssueType[];
}

export type GuestKind = "issue" | "chat";

export interface GuestMessage {
    uuid: string;
    sequence: number;
    side: "guest" | "agent";
    author: string | null;
    body: string | null;
    images: number;
    created_at: string | null;
}

/** A guest's thread as the public API shows it. */
export interface GuestThread {
    uuid: string;
    reference: string;
    kind: GuestKind;
    type: string | null;
    status: string;
    can_reply: boolean;
    last_sequence: number;
    last_activity_at: string | null;
    linked_issue_uuid: string | null;
    messages?: GuestMessage[];
}

/** What this browser remembers: the guest's details and a secret for each of its threads. */
export interface GuestStore {
    name: string;
    phone: string;
    threads: { uuid: string; token: string }[];
}

export const EMPTY_CONFIG: LoginSupportConfig = {
    enabled: false,
    open_by_default: true,
    title: { en: "", bn: "" },
    welcome: { en: "", bn: "" },
    hours: { en: "", bn: "" },
    contacts: [],
    tickets_enabled: false,
    chat_enabled: false,
    chat_greeting: { en: "", bn: "" },
    types: [],
};

const GUEST_KEY = "login-support:guest";
const MAX_REMEMBERED = 10;

export function localText(value: LocalText | undefined, language: string | undefined): string {
    if (!value) return "";
    const preferred = language?.startsWith("bn") ? value.bn : value.en;
    return (preferred ?? "").trim() || (value.en ?? "").trim() || (value.bn ?? "").trim();
}

export function newId(prefix: string): string {
    return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** 32 random bytes as hex: the secret only this browser holds for a thread. */
export function newGuestToken(): string {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Bangladesh mobile: 01XXXXXXXXX, with or without +880. */
export function validGuestPhone(value: string): boolean {
    const digits = value.replace(/\D/g, "");
    return /^(?:880|0)1[3-9]\d{8}$/.test(digits);
}

/** WhatsApp numbers the platform lists: digits, spaces and dashes, an optional leading +. */
export function validContactNumber(value: string): boolean {
    return /^\+?[0-9][0-9 -]{6,18}$/.test(value.trim());
}

/** open / resolved / closed / moved, for the guest's badge. */
export function guestStatus(status: string): "open" | "resolved" | "closed" | "converted" {
    if (status === "resolved") return "resolved";
    if (status === "closed") return "closed";
    if (status === "converted") return "converted";
    return "open";
}

function readGuest(): GuestStore {
    try {
        const raw = window.localStorage.getItem(GUEST_KEY);
        const value = raw ? (JSON.parse(raw) as Partial<GuestStore>) : null;
        if (!value) return { name: "", phone: "", threads: [] };
        return {
            name: typeof value.name === "string" ? value.name : "",
            phone: typeof value.phone === "string" ? value.phone : "",
            threads: Array.isArray(value.threads)
                ? value.threads.filter((item): item is { uuid: string; token: string } =>
                    Boolean(item) && typeof item.uuid === "string" && /^[0-9a-f]{64}$/i.test(String(item.token)))
                : [],
        };
    } catch {
        return { name: "", phone: "", threads: [] };
    }
}

/** The guest's store. `persist` false keeps it in memory only (the settings preview). */
export function useGuestStore(persist: boolean) {
    const [guest, setGuest] = useState<GuestStore>({ name: "", phone: "", threads: [] });
    const [loaded, setLoaded] = useState(!persist);
    useEffect(() => {
        if (!persist) return;
        setGuest(readGuest());
        setLoaded(true);
    }, [persist]);
    const update = useCallback((change: (current: GuestStore) => GuestStore) => {
        setGuest((current) => {
            const next = change(current);
            const trimmed = { ...next, threads: next.threads.slice(0, MAX_REMEMBERED) };
            if (persist) window.localStorage.setItem(GUEST_KEY, JSON.stringify(trimmed));
            return trimmed;
        });
    }, [persist]);
    return { guest, loaded, update };
}

/** What a login page receives (GET public/login-support): only the parts switched on. */
export interface PublicLoginSupport {
    enabled: boolean;
    open_by_default: boolean;
    title: LocalText;
    welcome: LocalText;
    hours: LocalText;
    contacts: { id: string; label: LocalText; number: string }[];
    tickets_enabled: boolean;
    chat_enabled: boolean;
    chat_greeting: LocalText;
    types: IssueType[];
}

/** The settings as a login page would see them, for the live preview (mirrors the API's filter). */
export function publicView(config: LoginSupportConfig): PublicLoginSupport {
    const tickets = config.tickets_enabled && config.types.some((type) => type.ticket);
    const chats = config.chat_enabled && config.types.some((type) => type.chat);
    return {
        enabled: config.enabled,
        open_by_default: config.open_by_default,
        title: config.title,
        welcome: config.welcome,
        hours: config.hours,
        contacts: config.contacts.filter((contact) => contact.enabled && contact.number.trim())
            .map(({ id, label, number }) => ({ id, label, number })),
        tickets_enabled: tickets,
        chat_enabled: chats,
        chat_greeting: config.chat_greeting,
        types: config.types
            .map((type) => ({ ...type, ticket: type.ticket && tickets, chat: type.chat && chats }))
            .filter((type) => type.ticket || type.chat),
    };
}
