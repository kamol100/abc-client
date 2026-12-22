"use client";

import { FC, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslation } from "react-i18next";
import { Loader2, Phone, Smartphone, Ticket, Wifi } from "lucide-react";
import InputField from "@/components/form/input-field";
import MyButton from "@/components/my-button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/helper/helper";
import { usePackageLine } from "@/components/hotspot-vouchers/hotspot-voucher-print-dialog";
import {
    buyHotspotPackage,
    checkHotspotCode,
    completeHotspotPayment,
    loginOnRouter,
} from "@/components/hotspot-portal/hotspot-portal-api";
import {
    HotspotBuyFormSchema,
    HotspotCodeFormSchema,
    buildReturnUrl,
    readHandOff,
    type HotspotBuyFormInput,
    type HotspotCodeFormInput,
    type HotspotPortalVoucher,
    type HotspotPortalZone,
    type RouterHandOff,
} from "@/components/hotspot-portal/hotspot-portal-type";

/** How the visit to bKash ended, told on top of the page. */
type PaymentNotice =
    | { kind: "checking" }
    | { kind: "bought"; voucher: HotspotPortalVoucher }
    | { kind: "processing" }
    | { kind: "failed"; message: string | null }
    | { kind: "cancelled" };

/** One line of the page that tells something went wrong. It keeps its height, so the form under it does not move. */
const Problem: FC<{ text: string | null }> = ({ text }) => (
    <p role="alert" className="min-h-5 text-sm text-destructive">
        {text}
    </p>
);

/** The code the customer just bought, large enough to read and write down. */
const BoughtCode: FC<{ voucher: HotspotPortalVoucher; handOff: RouterHandOff; smsCode: boolean }> = ({ voucher, handOff, smsCode }) => {
    const { t } = useTranslation();
    const canConnect = voucher.on_router && handOff.login !== null;

    return (
        <Card className="rounded-2xl border-primary/40">
            <CardContent className="space-y-3 p-5 text-center">
                <p className="text-sm text-muted-foreground">{t("hotspot.portal.bought.title", { package: voucher.package ?? "" })}</p>
                <p className="font-mono text-3xl font-bold tracking-wider" data-testid="bought-code">
                    {voucher.code}
                </p>
                <p className="text-sm text-muted-foreground">
                    {t(smsCode ? "hotspot.portal.bought.keep_sms" : "hotspot.portal.bought.keep")}
                </p>
                {canConnect ? (
                    <MyButton
                        icon={false}
                        size="lg"
                        className="w-full"
                        onClick={() => loginOnRouter(handOff.login as string, voucher.code, handOff.orig)}
                    >
                        {t("hotspot.portal.code.connect")}
                    </MyButton>
                ) : (
                    <p className="theme-tone-warning text-sm">
                        {t(voucher.on_router ? "hotspot.portal.bought.join_wifi" : "hotspot.portal.bought.not_ready")}
                    </p>
                )}
            </CardContent>
        </Card>
    );
};

const PaymentNoticeBox: FC<{ notice: PaymentNotice; handOff: RouterHandOff; zone: HotspotPortalZone }> = ({ notice, handOff, zone }) => {
    const { t } = useTranslation();

    if (notice.kind === "bought") {
        return <BoughtCode voucher={notice.voucher} handOff={handOff} smsCode={zone.sms_code} />;
    }

    const text = {
        checking: t("pay.bkash.executing"),
        processing: t("hotspot.portal.buy.processing", { phone: zone.help_phone ?? "" }),
        failed: notice.kind === "failed" && notice.message ? notice.message : t("pay.bkash.failed"),
        cancelled: t("pay.bkash.cancelled"),
    }[notice.kind];

    return (
        <Card className="rounded-2xl">
            <CardContent
                role="status"
                className={cn(
                    "flex items-center gap-3 p-5 text-sm",
                    (notice.kind === "failed" || notice.kind === "cancelled") && "text-destructive",
                )}
            >
                {notice.kind === "checking" && <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />}
                <span>{text}</span>
            </CardContent>
        </Card>
    );
};

const CodeForm: FC<{ zone: HotspotPortalZone; handOff: RouterHandOff }> = ({ zone, handOff }) => {
    const { t } = useTranslation();
    const [problem, setProblem] = useState<string | null>(null);
    const [accepted, setAccepted] = useState<HotspotPortalVoucher | null>(null);
    const form = useForm<HotspotCodeFormInput>({ resolver: zodResolver(HotspotCodeFormSchema), defaultValues: { code: "" } });

    const onSubmit = async ({ code }: HotspotCodeFormInput) => {
        setProblem(null);
        setAccepted(null);
        const result = await checkHotspotCode(zone.id, code);
        if (!result.ok) {
            setProblem(result.message ?? t("hotspot.portal.code.errors.failed"));
            return;
        }
        if (handOff.login) {
            loginOnRouter(handOff.login, result.data.code, handOff.orig);
            return;
        }
        // Opened away from the zone's Wi-Fi: the code is right, but there is no router to hand it to.
        setAccepted(result.data);
    };

    return (
        <Card className="rounded-2xl">
            <CardContent className="p-5">
                <FormProvider {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
                        <InputField
                            name="code"
                            label={{ labelText: "hotspot.portal.code.label" }}
                            placeholder="hotspot.portal.code.placeholder"
                            prefix={<Ticket className="size-4" aria-hidden />}
                            autoComplete="off"
                            reserveErrorSpace
                        />
                        <Problem text={accepted ? null : problem} />
                        {accepted && (
                            <p role="status" className="theme-tone-success text-sm">
                                {t("hotspot.portal.code.accepted", { package: accepted.package ?? "" })}
                            </p>
                        )}
                        <MyButton type="submit" icon={false} size="lg" className="w-full" loading={form.formState.isSubmitting} disabled={form.formState.isSubmitting}>
                            {t("hotspot.portal.code.connect")}
                        </MyButton>
                    </form>
                </FormProvider>
            </CardContent>
        </Card>
    );
};

const BuyForm: FC<{ zone: HotspotPortalZone; handOff: RouterHandOff }> = ({ zone, handOff }) => {
    const { t } = useTranslation();
    const packageLine = usePackageLine();
    const [chosen, setChosen] = useState<string>(zone.packages[0]?.id ?? "");
    const [problem, setProblem] = useState<string | null>(null);
    const form = useForm<HotspotBuyFormInput>({ resolver: zodResolver(HotspotBuyFormSchema), defaultValues: { phone: "" } });
    const selected = zone.packages.find((item) => item.id === chosen);

    const onSubmit = async ({ phone }: HotspotBuyFormInput) => {
        setProblem(null);
        const result = await buyHotspotPackage(zone.id, {
            package_id: chosen,
            phone,
            callback: buildReturnUrl(window.location.origin, zone.id, handOff),
            mac: handOff.mac,
        });
        if (result.ok && result.data.bkashURL) {
            window.location.href = result.data.bkashURL;
            return;
        }
        setProblem((result.ok ? null : result.message) ?? t("pay.bkash.create_failed"));
    };

    return (
        <Card className="rounded-2xl">
            <CardContent className="space-y-4 p-5">
                <h2 className="text-base font-semibold">{t("hotspot.portal.buy.title")}</h2>
                <div role="radiogroup" aria-label={t("hotspot.portal.buy.title")} className="space-y-2">
                    {zone.packages.map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            role="radio"
                            aria-checked={item.id === chosen}
                            onClick={() => setChosen(item.id)}
                            className={cn(
                                "flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors",
                                item.id === chosen ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50",
                            )}
                        >
                            <span className="flex min-w-0 flex-col">
                                <span className="font-medium">{item.name}</span>
                                <span className="text-xs text-muted-foreground">{packageLine(item)}</span>
                            </span>
                            <span className="shrink-0 text-lg font-semibold tabular-nums">
                                {t("hotspot.voucher.card.price", { price: formatMoney(item.price) })}
                            </span>
                        </button>
                    ))}
                </div>
                <FormProvider {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
                        <InputField
                            name="phone"
                            type="tel"
                            label={{ labelText: "hotspot.portal.buy.phone.label" }}
                            placeholder="hotspot.portal.buy.phone.placeholder"
                            prefix={<Smartphone className="size-4" aria-hidden />}
                            reserveErrorSpace
                        />
                        <p className="text-xs text-muted-foreground">
                            {t(zone.sms_code ? "hotspot.portal.buy.phone.help_sms" : "hotspot.portal.buy.phone.help")}
                        </p>
                        <Problem text={problem} />
                        <MyButton
                            type="submit"
                            icon={false}
                            size="lg"
                            className="w-full"
                            loading={form.formState.isSubmitting}
                            disabled={form.formState.isSubmitting || !selected}
                        >
                            {t("hotspot.portal.buy.pay", { price: selected ? formatMoney(selected.price) : "" })}
                        </MyButton>
                    </form>
                </FormProvider>
            </CardContent>
        </Card>
    );
};

/** The login page of a hotspot zone: type a code, or buy a package with bKash. */
const HotspotPortalView: FC<{ zone: HotspotPortalZone }> = ({ zone }) => {
    const { t } = useTranslation();
    const searchParams = useSearchParams();
    const handOff = useMemo(() => readHandOff(new URLSearchParams(searchParams.toString())), [searchParams]);
    const paymentID = searchParams.get("paymentID");
    const bkashStatus = searchParams.get("status");
    const routerError = searchParams.get("error");
    const [notice, setNotice] = useState<PaymentNotice | null>(
        paymentID || bkashStatus ? (bkashStatus === "cancel" ? { kind: "cancelled" } : bkashStatus === "failure" || !paymentID ? { kind: "failed", message: null } : { kind: "checking" }) : null,
    );

    useEffect(() => {
        if (!paymentID || bkashStatus === "cancel" || bkashStatus === "failure") return;
        let active = true;

        void completeHotspotPayment(paymentID).then((result) => {
            if (!active) return;
            if (!result.ok) {
                setNotice({ kind: "failed", message: result.message });
            } else if (result.data.voucher) {
                setNotice({ kind: "bought", voucher: result.data.voucher });
            } else {
                setNotice({ kind: "processing" });
            }
        });

        return () => {
            active = false;
        };
    }, [paymentID, bkashStatus]);

    return (
        <main className="theme-canvas mx-auto flex min-h-svh w-full max-w-md flex-col gap-4 px-4 py-6">
            <header className="space-y-1 px-1">
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Wifi className="size-4" aria-hidden />
                    <span>{zone.company ?? zone.name}</span>
                </p>
                <h1 className="text-2xl font-bold tracking-tight">{zone.title}</h1>
            </header>

            {notice && <PaymentNoticeBox notice={notice} handOff={handOff} zone={zone} />}
            {!zone.running && (
                <p role="status" className="theme-tone-warning px-1 text-sm">
                    {t("hotspot.portal.switched_off")}
                </p>
            )}
            {routerError && !notice && <Problem text={routerError} />}

            <CodeForm zone={zone} handOff={handOff} />
            {zone.online_sale && zone.packages.length > 0 && <BuyForm zone={zone} handOff={handOff} />}

            {zone.help_phone && (
                <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                    <Phone className="size-4" aria-hidden />
                    <a href={`tel:${zone.help_phone}`}>{t("hotspot.voucher.card.help", { phone: zone.help_phone })}</a>
                </p>
            )}
        </main>
    );
};

export default HotspotPortalView;
