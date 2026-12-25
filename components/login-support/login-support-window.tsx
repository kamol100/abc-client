"use client";

/**
 * The help window at the bottom right of the staff login page (/admin): WhatsApp numbers
 * to copy or open, and a chat or ticket for someone who cannot sign in. The platform sets
 * it up under Support inbox → Login page support; replies come from the Support inbox.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import {
    ArrowLeft,
    Check,
    ChevronRight,
    Copy,
    Headset,
    ImageIcon,
    MessageCircle,
    SendHorizontal,
    TicketPlus,
    X,
} from "lucide-react";
import MyButton from "@/components/my-button";
import InputField from "@/components/form/input-field";
import TextareaField from "@/components/form/textarea-field";
import { Skeleton } from "@/components/ui/skeleton";
import { WhatsAppIcon, whatsAppHref } from "@/components/clients/client-whatsapp-link";
import { guestErrorKey } from "@/components/login-support/login-support-api";
import { apiDriver, previewDriver, type GuestDriver } from "@/components/login-support/login-support-driver";
import {
    guestStatus,
    localText,
    newGuestToken,
    useGuestStore,
    validGuestPhone,
    type GuestKind,
    type GuestMessage,
    type GuestStore,
    type GuestThread,
    type PublicLoginSupport,
} from "@/components/login-support/login-support-model";
import { supportRequestId } from "@/components/platform-support/support-model";
import { cn } from "@/lib/utils";

type View = { name: "home" } | { name: "form"; kind: GuestKind } | { name: "thread"; uuid: string; created?: boolean };

/** How often an open conversation asks for new replies while the page is visible. */
const POLL_CHAT_MS = 5000;
const POLL_ISSUE_MS = 20000;

type Props = {
    config: PublicLoginSupport;
    /** Settings page preview: drawn inside its frame, open, nothing sent or remembered. */
    preview?: boolean;
};

export function LoginSupportWindow({ config, preview = false }: Props) {
    const { t, i18n } = useTranslation();
    // "auto": opened by the setting. CSS shows it from the md breakpoint only, so a phone's
    // login form stays free (no flash: the server renders the same markup).
    const [open, setOpen] = useState<boolean | "auto">(preview || (config.open_by_default ? "auto" : false));
    const [view, setView] = useState<View>({ name: "home" });
    const { guest, loaded, update } = useGuestStore(!preview);
    const driver = useMemo<GuestDriver>(() => (preview ? previewDriver() : apiDriver), [preview]);
    const [summaries, setSummaries] = useState<Record<string, GuestThread>>({});
    const [listed, setListed] = useState(false);
    const language = i18n.language;

    const remember = useCallback((thread: GuestThread) => {
        setSummaries((current) => ({ ...current, [thread.uuid]: { ...current[thread.uuid], ...thread } }));
    }, []);

    // The threads this browser holds secrets for, refreshed each time the window opens.
    const items = guest.threads;
    useEffect(() => {
        if (!open || !loaded) return;
        if (items.length === 0) { setListed(true); return; }
        let cancelled = false;
        void driver.lookup(items, false).then((result) => {
            if (cancelled) return;
            setListed(true);
            if (!result.ok) return;
            const found = new Set(result.data.threads.map((thread) => thread.uuid));
            setSummaries((current) => ({ ...current, ...Object.fromEntries(result.data.threads.map((thread) => [thread.uuid, thread])) }));
            // A thread the server no longer knows for this secret is forgotten.
            if (found.size !== items.length) {
                update((current) => ({ ...current, threads: current.threads.filter((item) => found.has(item.uuid)) }));
            }
        });
        return () => { cancelled = true; };
    }, [open, loaded, driver, update, items]);

    if (!config.enabled) return null;

    const position = preview ? "absolute" : "fixed";
    const title = localText(config.title, language);
    const threadToken = view.name === "thread" ? guest.threads.find((item) => item.uuid === view.uuid)?.token : undefined;

    return (
        <>
            {open !== false && (
                <section
                    role="dialog"
                    aria-label={title}
                    className={cn(
                        position,
                        "bottom-20 right-4 z-50 flex h-[min(600px,calc(100svh-7rem))] w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl",
                        preview && "h-[calc(100%-6rem)]",
                        // After the base classes: cn() keeps the last display class.
                        open === "auto" && "hidden md:flex",
                    )}
                >
                    <header className="flex h-16 shrink-0 items-center gap-2 bg-primary px-3 text-primary-foreground">
                        {view.name === "home" ? (
                            <span className="flex size-9 items-center justify-center rounded-full bg-primary-foreground/15">
                                <Headset className="size-5" aria-hidden />
                            </span>
                        ) : (
                            <MyButton type="button" variant="ghost" size="icon" aria-label={t("login_support.back")}
                                className="size-9 text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"
                                onClick={() => setView({ name: "home" })}>
                                <ArrowLeft className="size-5" aria-hidden />
                            </MyButton>
                        )}
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">{title}</p>
                            <p className="flex items-center gap-1.5 truncate text-xs text-primary-foreground/80">
                                <span className="size-2 shrink-0 rounded-full bg-success" aria-hidden />
                                {localText(config.hours, language)}
                            </p>
                        </div>
                        <MyButton type="button" variant="ghost" size="icon" aria-label={t("login_support.close")}
                            className="size-9 text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"
                            onClick={() => setOpen(false)}>
                            <X className="size-5" aria-hidden />
                        </MyButton>
                    </header>

                    {view.name === "home" && (
                        <HomeView config={config} guest={guest} summaries={summaries} listed={listed} language={language}
                            onStart={(kind) => setView({ name: "form", kind })}
                            onOpenThread={(uuid) => setView({ name: "thread", uuid })} />
                    )}
                    {view.name === "form" && (
                        <StartForm config={config} kind={view.kind} guest={guest} language={language} driver={driver}
                            onCreated={(thread, token, details) => {
                                remember(thread);
                                update((current) => ({
                                    ...details,
                                    threads: [{ uuid: thread.uuid, token }, ...current.threads.filter((item) => item.uuid !== thread.uuid)],
                                }));
                                setView({ name: "thread", uuid: thread.uuid, created: true });
                            }} />
                    )}
                    {view.name === "thread" && threadToken && (
                        <ThreadView key={view.uuid} config={config} uuid={view.uuid} token={threadToken} summary={summaries[view.uuid]}
                            guest={guest} language={language} driver={driver} created={view.created ?? false}
                            onSummary={remember}
                            onOpenIssue={(uuid) => {
                                update((current) => current.threads.some((item) => item.uuid === uuid) ? current : {
                                    ...current,
                                    threads: [{ uuid, token: threadToken }, ...current.threads],
                                });
                                setView({ name: "thread", uuid });
                            }} />
                    )}
                </section>
            )}

            <MyButton type="button" unstyled aria-expanded={open !== false} aria-label={t("login_support.launcher")}
                onClick={() => setOpen((value) => {
                    // Auto-opened: shown (so the click closes it) only on wide screens.
                    if (value === "auto") return !window.matchMedia("(min-width: 768px)").matches;
                    return !value;
                })}
                className={cn(
                    position,
                    "bottom-4 right-4 z-50 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105 hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 [&_svg]:size-6",
                )}>
                {open === "auto"
                    ? <><Headset className="md:hidden" aria-hidden /><X className="hidden md:block" aria-hidden /></>
                    : open ? <X aria-hidden /> : <Headset aria-hidden />}
            </MyButton>
        </>
    );
}

function HomeView({ config, guest, summaries, listed, language, onStart, onOpenThread }: {
    config: PublicLoginSupport;
    guest: GuestStore;
    summaries: Record<string, GuestThread>;
    listed: boolean;
    language: string;
    onStart: (kind: GuestKind) => void;
    onOpenThread: (uuid: string) => void;
}) {
    const { t } = useTranslation();
    const remembered = guest.threads.filter((item) => summaries[item.uuid]);

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
            <p className="text-sm text-muted-foreground">{localText(config.welcome, language)}</p>

            {config.contacts.length > 0 && (
                <Section title={t("login_support.whatsapp_title")}>
                    <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
                        {config.contacts.map((contact) => (
                            <ContactRow key={contact.id} label={localText(contact.label, language)} number={contact.number} />
                        ))}
                    </ul>
                </Section>
            )}

            {(config.chat_enabled || config.tickets_enabled) && (
                <Section title={t("login_support.write_to_us")}>
                    <div className={cn("grid gap-2", config.chat_enabled && config.tickets_enabled ? "grid-cols-2" : "grid-cols-1")}>
                        {config.chat_enabled && (
                            <StartTile icon={<MessageCircle aria-hidden />} title={t("login_support.start_chat")}
                                hint={t("login_support.start_chat_hint")} onClick={() => onStart("chat")} />
                        )}
                        {config.tickets_enabled && (
                            <StartTile icon={<TicketPlus aria-hidden />} title={t("login_support.create_ticket")}
                                hint={t("login_support.create_ticket_hint")} onClick={() => onStart("issue")} />
                        )}
                    </div>
                </Section>
            )}

            {guest.threads.length > 0 && (!listed || remembered.length > 0) && (
                <Section title={t("login_support.your_requests")}>
                    <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
                        {!listed && guest.threads.map((item) => (
                            <li key={item.uuid} className="flex h-[58px] items-center gap-3 px-3">
                                <Skeleton className="size-4 rounded" />
                                <span className="flex flex-1 flex-col gap-1.5"><Skeleton className="h-3.5 w-2/3" /><Skeleton className="h-3 w-1/2" /></span>
                            </li>
                        ))}
                        {listed && remembered.map(({ uuid }) => {
                            const thread = summaries[uuid];
                            return (
                                <li key={uuid}>
                                    <MyButton type="button" unstyled onClick={() => onOpenThread(uuid)}
                                        className="flex h-auto w-full items-center justify-start gap-3 whitespace-normal rounded-none px-3 py-2.5 text-left font-normal hover:bg-muted/60">
                                        {thread.kind === "chat"
                                            ? <MessageCircle className="shrink-0 text-muted-foreground" aria-hidden />
                                            : <TicketPlus className="shrink-0 text-muted-foreground" aria-hidden />}
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-sm font-medium">{thread.type ?? t(`login_support.kind.${thread.kind}`)}</span>
                                            <span className="block truncate text-xs text-muted-foreground">
                                                {t(`login_support.kind.${thread.kind}`)} · {thread.reference}
                                            </span>
                                        </span>
                                        <StatusBadge status={thread.status} />
                                        <ChevronRight className="shrink-0 text-muted-foreground" aria-hidden />
                                    </MyButton>
                                </li>
                            );
                        })}
                    </ul>
                </Section>
            )}
        </div>
    );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <div className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
            {children}
        </div>
    );
}

function ContactRow({ label, number }: { label: string; number: string }) {
    const { t } = useTranslation();
    const [copied, setCopied] = useState(false);
    useEffect(() => {
        if (!copied) return;
        const timer = window.setTimeout(() => setCopied(false), 1500);
        return () => window.clearTimeout(timer);
    }, [copied]);

    return (
        <li className="flex items-center gap-3 px-3 py-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-success/15 text-success">
                <WhatsAppIcon className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
                <span className="block truncate text-xs text-muted-foreground">{label}</span>
                <span className="block truncate font-mono text-sm font-medium tabular-nums">{number}</span>
            </span>
            <MyButton type="button" variant="ghost" size="icon" className="size-9"
                aria-label={t(copied ? "login_support.copied" : "login_support.copy_number")}
                tooltip={t(copied ? "login_support.copied" : "login_support.copy_number")}
                onClick={() => {
                    void navigator.clipboard?.writeText(number).then(() => setCopied(true), () => setCopied(false));
                }}>
                {copied ? <Check className="text-success" aria-hidden /> : <Copy aria-hidden />}
            </MyButton>
            <a href={whatsAppHref(number)} target="_blank" rel="noopener noreferrer"
                aria-label={t("login_support.open_whatsapp")} title={t("login_support.open_whatsapp")}
                className="flex size-9 shrink-0 items-center justify-center rounded-md bg-success text-success-foreground hover:bg-success/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <WhatsAppIcon className="size-5" />
            </a>
        </li>
    );
}

function StartTile({ icon, title, hint, onClick }: { icon: ReactNode; title: string; hint: string; onClick: () => void }) {
    return (
        <MyButton type="button" unstyled onClick={onClick}
            className="flex h-auto flex-col items-start justify-start gap-1.5 whitespace-normal rounded-xl border border-border p-3 text-left font-normal transition-colors hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-5">
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">{icon}</span>
            <span className="text-sm font-semibold">{title}</span>
            <span className="text-xs text-muted-foreground">{hint}</span>
        </MyButton>
    );
}

function StatusBadge({ status }: { status: string }) {
    const { t } = useTranslation();
    const value = guestStatus(status);
    return (
        <span className={cn(
            "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium",
            value === "open" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
        )}>
            {t(`login_support.status.${value}`)}
        </span>
    );
}

type StartValues = { name: string; phone: string; message: string };

function StartForm({ config, kind, guest, language, driver, onCreated }: {
    config: PublicLoginSupport;
    kind: GuestKind;
    guest: GuestStore;
    language: string;
    driver: GuestDriver;
    onCreated: (thread: GuestThread, token: string, details: { name: string; phone: string }) => void;
}) {
    const { t } = useTranslation();
    const types = config.types.filter((item) => (kind === "chat" ? item.chat : item.ticket));
    const [typeId, setTypeId] = useState(types[0]?.id ?? "");
    const [typeMissing, setTypeMissing] = useState(false);
    const [errorKey, setErrorKey] = useState<string | null>(null);
    const known = Boolean(guest.name && guest.phone);
    const [editDetails, setEditDetails] = useState(!known);
    const form = useForm<StartValues>({ defaultValues: { name: guest.name, phone: guest.phone, message: "" } });
    // One secret and request id per form: a retry after a lost answer finds the same thread.
    const attempt = useRef({ token: newGuestToken(), requestId: supportRequestId() });

    const submit = form.handleSubmit(async (values) => {
        const type = types.find((item) => item.id === typeId);
        if (!type) { setTypeMissing(true); return; }
        setErrorKey(null);
        const details = { name: values.name.trim(), phone: values.phone.trim() };
        const result = await driver.start({
            kind,
            type_id: type.id,
            type_name: localText(type.name, "en"),
            ...details,
            body: values.message.trim(),
            token: attempt.current.token,
            client_request_id: attempt.current.requestId,
        });
        if (!result.ok) { setErrorKey(guestErrorKey(result.code)); return; }
        onCreated(result.data, attempt.current.token, details);
    });

    return (
        <FormProvider {...form}>
            <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
                <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
                    <div>
                        <h3 className="text-base font-semibold">{t(kind === "chat" ? "login_support.start_chat" : "login_support.create_ticket")}</h3>
                        <p className="text-xs text-muted-foreground">{t(kind === "chat" ? "login_support.chat_form_intro" : "login_support.ticket_form_intro")}</p>
                    </div>

                    {editDetails ? (
                        <div className="grid grid-cols-1 gap-3">
                            <InputField name="name" autoComplete="name"
                                label={{ labelText: "login_support.fields.name", mandatory: true }}
                                placeholder={t("login_support.fields.name_placeholder")}
                                rules={{
                                    required: t("login_support.errors.name"),
                                    validate: (value: string) => value.trim().length >= 2 || t("login_support.errors.name"),
                                }} />
                            <InputField name="phone" type="tel" autoComplete="tel"
                                label={{ labelText: "login_support.fields.phone", mandatory: true }}
                                placeholder="01XXXXXXXXX"
                                rules={{
                                    required: t("login_support.errors.phone"),
                                    validate: (value: string) => validGuestPhone(value) || t("login_support.errors.phone"),
                                }} />
                        </div>
                    ) : (
                        <div className="flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 text-sm">
                            <span className="min-w-0 flex-1 truncate">
                                {t("login_support.sending_as")} <span className="font-medium">{guest.name}</span> · {guest.phone}
                            </span>
                            <MyButton type="button" variant="link" className="h-auto p-0 text-xs" onClick={() => setEditDetails(true)}>
                                {t("login_support.change")}
                            </MyButton>
                        </div>
                    )}

                    <fieldset className="flex flex-col gap-2">
                        <legend className="mb-2 text-sm font-medium">
                            {t("login_support.fields.type")} <span className="text-destructive">*</span>
                        </legend>
                        <div className="flex flex-wrap gap-2">
                            {types.map((type) => (
                                <MyButton key={type.id} type="button" size="sm" aria-pressed={type.id === typeId}
                                    variant={type.id === typeId ? "default" : "outline"} className="rounded-full"
                                    onClick={() => { setTypeId(type.id); setTypeMissing(false); }}>
                                    {localText(type.name, language)}
                                </MyButton>
                            ))}
                        </div>
                        <p className={cn("min-h-4 text-xs text-destructive", !typeMissing && "invisible")}>{t("login_support.errors.type")}</p>
                    </fieldset>

                    <TextareaField name="message" rows={4}
                        label={{ labelText: kind === "chat" ? "login_support.fields.message" : "login_support.fields.details", mandatory: true }}
                        placeholder={t(kind === "chat" ? "login_support.fields.message_placeholder" : "login_support.fields.details_placeholder")}
                        rules={{
                            required: t("login_support.errors.message"),
                            maxLength: { value: 2000, message: t("login_support.errors.too_long") },
                        }} />
                </div>
                <div className="shrink-0 border-t border-border p-3">
                    <p role="alert" className={cn("mb-2 text-xs text-destructive", !errorKey && "hidden")}>{errorKey ? t(errorKey) : ""}</p>
                    <MyButton type="submit" className="w-full" loading={form.formState.isSubmitting}>
                        <SendHorizontal aria-hidden />
                        {t(kind === "chat" ? "login_support.send_start_chat" : "login_support.send_ticket")}
                    </MyButton>
                </div>
            </form>
        </FormProvider>
    );
}

function ThreadView({ config, uuid, token, summary, guest, language, driver, created, onSummary, onOpenIssue }: {
    config: PublicLoginSupport;
    uuid: string;
    token: string;
    summary: GuestThread | undefined;
    guest: GuestStore;
    language: string;
    driver: GuestDriver;
    created: boolean;
    onSummary: (thread: GuestThread) => void;
    onOpenIssue: (uuid: string) => void;
}) {
    const { t, i18n } = useTranslation();
    const [messages, setMessages] = useState<GuestMessage[]>([]);
    const [loaded, setLoaded] = useState(false);
    const [missing, setMissing] = useState(false);
    const [errorKey, setErrorKey] = useState<string | null>(null);
    const listRef = useRef<HTMLDivElement>(null);
    const lastSequence = useRef<number | null>(null);
    const form = useForm<{ body: string }>({ defaultValues: { body: "" } });
    const thread = summary;
    const timeFormat = useMemo(() => new Intl.DateTimeFormat(i18n.language, { hour: "numeric", minute: "2-digit" }), [i18n.language]);

    const merge = useCallback((incoming: GuestMessage[]) => {
        if (incoming.length === 0) return;
        setMessages((current) => {
            const known = new Set(current.map((item) => item.sequence));
            const next = [...current, ...incoming.filter((item) => !known.has(item.sequence))].sort((a, b) => a.sequence - b.sequence);
            lastSequence.current = next.at(-1)?.sequence ?? lastSequence.current;
            return next;
        });
    }, []);

    const load = useCallback(async () => {
        const result = await driver.lookup([{ uuid, token, after: lastSequence.current }], true);
        if (!result.ok) return;
        const found = result.data.threads[0];
        if (!found) { setMissing(true); setLoaded(true); return; }
        const { messages: incoming, ...rest } = found;
        onSummary(rest);
        merge(incoming ?? []);
        setLoaded(true);
    }, [driver, merge, onSummary, token, uuid]);

    // First load, then new replies while this conversation is on screen and can still change.
    useEffect(() => {
        void load();
    }, [load]);
    const live = thread ? thread.can_reply : true;
    const kind = thread?.kind;
    useEffect(() => {
        if (!loaded || !live) return;
        const every = kind === "chat" ? POLL_CHAT_MS : POLL_ISSUE_MS;
        const timer = window.setInterval(() => {
            if (document.visibilityState === "visible" && navigator.onLine) void load();
        }, every);
        return () => window.clearInterval(timer);
    }, [kind, live, load, loaded]);

    useEffect(() => {
        const list = listRef.current;
        if (list) list.scrollTop = list.scrollHeight;
    }, [messages.length, loaded]);

    const send = form.handleSubmit(async ({ body }) => {
        const text = body.trim();
        if (!text) return;
        setErrorKey(null);
        const result = await driver.reply(uuid, { token, body: text, client_request_id: supportRequestId() });
        if (!result.ok) { setErrorKey(guestErrorKey(result.code)); void load(); return; }
        merge([result.data.message]);
        form.reset({ body: "" });
    });

    if (missing) {
        return <p className="flex flex-1 items-center justify-center p-6 text-center text-sm text-muted-foreground">{t("login_support.errors.not_found")}</p>;
    }

    const status = thread ? guestStatus(thread.status) : "open";
    const title = localText(config.title, language);
    const greeting = thread?.kind === "chat" ? localText(config.chat_greeting, language) : "";

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-4">
                {thread ? (
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{thread.type ?? t(`login_support.kind.${thread.kind}`)}</span>
                        <span className="block text-xs text-muted-foreground">{t(`login_support.kind.${thread.kind}`)} · {thread.reference}</span>
                    </span>
                ) : (
                    <span className="flex flex-1 flex-col gap-1.5"><Skeleton className="h-3.5 w-1/2" /><Skeleton className="h-3 w-1/3" /></span>
                )}
                {thread && <StatusBadge status={thread.status} />}
            </div>

            <div ref={listRef} className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto bg-muted/30 p-4" aria-live="polite">
                {created && thread?.kind === "issue" && (
                    <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-xs">
                        <p className="font-semibold text-foreground">{t("login_support.ticket_created", { reference: thread.reference })}</p>
                        <p className="mt-1 text-muted-foreground">{t("login_support.ticket_created_hint", { phone: guest.phone })}</p>
                    </div>
                )}
                {!loaded && (
                    <>
                        <Skeleton className="h-10 w-3/5 self-end rounded-2xl" />
                        <Skeleton className="h-10 w-2/3 self-start rounded-2xl" />
                    </>
                )}
                {messages.map((message, index) => (
                    <div key={message.uuid} className="contents">
                        <Bubble side={message.side} body={message.body} images={message.images}
                            meta={`${message.side === "agent" ? `${message.author ?? title} · ` : ""}${message.created_at ? timeFormat.format(new Date(message.created_at)) : ""}`} />
                        {/* The configured first reply, right after the guest's first chat message. */}
                        {index === 0 && greeting && <Bubble side="agent" body={greeting} images={0} meta={title} />}
                    </div>
                ))}
                {thread?.status === "converted" && (
                    <div className="rounded-lg border border-border bg-background p-3 text-xs">
                        <p className="text-muted-foreground">{t("login_support.converted")}</p>
                        {thread.linked_issue_uuid && (
                            <MyButton type="button" variant="link" className="mt-1 h-auto p-0 text-xs" onClick={() => onOpenIssue(thread.linked_issue_uuid as string)}>
                                {t("login_support.open_ticket")}
                            </MyButton>
                        )}
                    </div>
                )}
                {thread && !thread.can_reply && thread.status !== "converted" && (
                    <p className="self-center rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">
                        {t(status === "closed" ? "login_support.closed_note" : "login_support.errors.closed")}
                    </p>
                )}
            </div>

            {(!thread || thread.can_reply) && (
                <FormProvider {...form}>
                    <form onSubmit={send} className="shrink-0 border-t border-border p-3">
                        <p role="alert" className={cn("mb-2 text-xs text-destructive", !errorKey && "hidden")}>{errorKey ? t(errorKey) : ""}</p>
                        <div className="flex items-end gap-2">
                            <TextareaField name="body" rows={1} className="flex-1"
                                placeholder={t("login_support.reply_placeholder")}
                                rules={{ maxLength: { value: 2000, message: t("login_support.errors.too_long") } }}
                                onKeyDown={(event) => {
                                    if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void send(); }
                                }} />
                            <MyButton type="submit" size="icon" aria-label={t("login_support.send")} className="shrink-0"
                                loading={form.formState.isSubmitting} disabled={!loaded}>
                                {!form.formState.isSubmitting && <SendHorizontal aria-hidden />}
                            </MyButton>
                        </div>
                    </form>
                </FormProvider>
            )}
        </div>
    );
}

function Bubble({ side, body, images, meta }: { side: "guest" | "agent"; body: string | null; images: number; meta: string }) {
    const { t } = useTranslation();
    return (
        <div className={cn("flex max-w-[85%] flex-col gap-0.5", side === "guest" ? "items-end self-end" : "items-start self-start")}>
            <div className={cn(
                "whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm",
                side === "guest" ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm border border-border bg-background",
            )}>
                {body}
                {images > 0 && (
                    <span className={cn("flex items-center gap-1 text-xs opacity-80", body && "mt-1")}>
                        <ImageIcon className="size-3.5" aria-hidden />{t("login_support.picture_sent", { count: images })}
                    </span>
                )}
            </div>
            <span className="px-1 text-[11px] text-muted-foreground">{meta}</span>
        </div>
    );
}
