"use client";

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Copy } from "lucide-react";
import { toast } from "react-toastify";
import Card from "@/components/card";
import { CLIENT_ROUTER_PERMISSIONS } from "@/components/clients/router/client-router-type";
import MyButton from "@/components/my-button";
import { Skeleton } from "@/components/ui/skeleton";
import { usePermissions, useProfile } from "@/context/app-provider";
import useApiMutation from "@/hooks/use-api-mutation";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { copyTextToClipboard } from "@/lib/helper/helper";

/** `GET /client-routers/setup`: what to type into a router so it calls the ACS. */
export interface RouterSetup {
    enabled: boolean;
    acs_url: string | null;
    inform_interval: number;
    account: { username: string; password: string } | null;
}

export const ROUTER_SETUP_QUERY_KEY = "client-router-setup";
const COPIED_MS = 2000;
const STEPS = ["open", "switch", "interval", "login", "save"] as const;

type RowProps = { label: string; value?: string | null; loading: boolean; testId: string };

/** A value to copy into the router. One height while it loads, shows a value or has none. */
function CopyRow({ label, value, loading, testId }: RowProps) {
    const { t } = useTranslation();
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (!copied) return;
        const timer = window.setTimeout(() => setCopied(false), COPIED_MS);
        return () => window.clearTimeout(timer);
    }, [copied]);

    const copy = async () => {
        if (!value) return;
        if (await copyTextToClipboard(value)) {
            setCopied(true);
            toast.success(t("client_routers.setup.copied"));
        } else {
            toast.error(t("common.request_failed"));
        }
    };

    // On a phone a URL or password takes two lines: the row is that high from the start.
    return (
        <div className="flex min-h-[3.3125rem] items-center gap-3 border-b px-4 py-1.5 last:border-b-0 sm:min-h-11">
            <span className="w-28 shrink-0 text-sm text-muted-foreground sm:w-40">{label}</span>
            {loading ? (
                <Skeleton className="h-5 flex-1" />
            ) : (
                <span className="min-w-0 flex-1 break-all font-mono text-sm" data-testid={testId}>
                    {value || "—"}
                </span>
            )}
            <MyButton
                action="edit"
                icon={false}
                size="icon"
                variant="ghost"
                className="shrink-0"
                disabled={!value}
                onClick={() => void copy()}
                tooltip={copied ? "client_routers.setup.copied" : "client_routers.setup.copy"}
                aria-label={`${t("client_routers.setup.copy")}: ${label}`}
            >
                {copied ? <Check className="h-4 w-4 text-primary" /> : <Copy className="h-4 w-4" />}
            </MyButton>
        </div>
    );
}

/**
 * Client routers → Setup (client-routers.setup): the ACS address and the company's login that go
 * into every router, and how to enter them. The company creates the login once; a reseller's staff
 * read it, because a reseller's routers use its company's login.
 */
export default function RouterSetup() {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    const { profile } = useProfile();
    const allowed = hasPermission(CLIENT_ROUTER_PERMISSIONS.setup);

    const { data, isLoading, isError } = useApiQuery<ApiResponse<RouterSetup>>({
        queryKey: [ROUTER_SETUP_QUERY_KEY],
        url: "client-routers/setup",
        pagination: false,
        enabled: allowed,
    });
    const setup = data?.data;

    const create = useApiMutation({
        url: "/client-routers/setup",
        method: "POST",
        invalidateKeys: ROUTER_SETUP_QUERY_KEY,
        successMessage: "client_routers.setup.created",
    });

    if (!allowed) return null;

    const account = setup?.account ?? null;
    const canCreate = !!setup && setup.enabled && !account && !profile?.reseller;
    const note = isError
        ? "client_routers.setup.load_failed"
        : setup && !setup.enabled
          ? "client_routers.setup.off"
          : setup && !account
            ? profile?.reseller
                ? "client_routers.setup.no_login_reseller"
                : "client_routers.setup.no_login"
            : "client_routers.setup.ready";

    // The page layout lays this out as a flex column. Each block keeps its own height (shrink-0):
    // a block that shrinks on a short screen clips its rows and moves what is below it.
    return (
        <div className="flex w-full max-w-3xl flex-col gap-4">
            <div className="min-w-0 shrink-0">
                <h1 className="text-xl font-semibold sm:text-2xl">{t("client_routers.setup.title")}</h1>
                <p className="text-sm text-muted-foreground">{t("client_routers.setup.subtitle")}</p>
            </div>

            <Card className="shrink-0 overflow-hidden" data-testid="router-setup-login">
                <CopyRow label={t("client_routers.setup.acs_url")} value={setup?.acs_url} loading={isLoading} testId="router-setup-url" />
                <CopyRow
                    label={t("client_routers.setup.username")}
                    value={account?.username}
                    loading={isLoading}
                    testId="router-setup-username"
                />
                <CopyRow
                    label={t("client_routers.setup.password")}
                    value={account?.password}
                    loading={isLoading}
                    testId="router-setup-password"
                />
            </Card>

            {/* The note and the button share one row of fixed height: nothing below moves when the login appears. */}
            <div className="flex min-h-10 shrink-0 flex-wrap items-center justify-between gap-3">
                {/* A div: the placeholder is a block and cannot sit inside a paragraph. */}
                <div className="text-sm text-muted-foreground" role="status" data-testid="router-setup-note">
                    {isLoading ? <Skeleton className="h-4 w-64" /> : t(note)}
                </div>
                {canCreate && (
                    <MyButton
                        action="create"
                        size="default"
                        loading={create.isPending}
                        disabled={create.isPending}
                        onClick={() => create.mutate()}
                        title="client_routers.setup.create"
                    />
                )}
            </div>

            <Card className="shrink-0 p-4">
                <h2 className="mb-2 text-sm font-semibold">{t("client_routers.setup.steps.title")}</h2>
                <ol className="m-0 list-decimal space-y-1.5 pl-5 text-sm">
                    {STEPS.map((step) => (
                        <li key={step}>
                            {t(`client_routers.setup.steps.${step}`, { seconds: setup?.inform_interval ?? 300 })}
                        </li>
                    ))}
                </ol>
                <p className="mt-3 text-xs text-muted-foreground">{t("client_routers.setup.steps.note")}</p>
            </Card>
        </div>
    );
}
