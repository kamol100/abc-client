"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight, Loader2, RefreshCw, ShieldCheck, Smartphone } from "lucide-react";
import InputField from "@/components/form/input-field";
import { MyButton } from "@/components/my-button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { PayFormSchema, type PayFormInput } from "@/components/pay/pay-form-schema";
import BkashPaymentResultNotice from "@/components/bkash-payment/bkash-payment-result-notice";
import PayInvoice from "@/components/pay/pay-invoice";
import type { ClientPaymentData, ClientPaymentResponse } from "@/types/pay-types";

const HOME_PATH = "/home";
const CAPTCHA_CHARSET = "0123456789";
const CAPTCHA_LENGTH = 4;
const NOISE_LINE_COUNT = 5;
const API_BASE = (process.env.NEXT_PUBLIC_API ?? "").replace(/\/$/, "");

type CaptchaVisual = {
  code: string;
  characterRotations: number[];
  characterOffsets: number[];
  noiseLines: Array<{ top: number; left: number; width: number; rotate: number }>;
};

const INITIAL_CAPTCHA: CaptchaVisual = {
  code: "0".repeat(CAPTCHA_LENGTH),
  characterRotations: Array.from({ length: CAPTCHA_LENGTH }, () => 0),
  characterOffsets: Array.from({ length: CAPTCHA_LENGTH }, () => 0),
  noiseLines: [],
};

function getRandomInteger(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateCaptcha() {
  const code = Array.from({ length: CAPTCHA_LENGTH }, () =>
    CAPTCHA_CHARSET.charAt(getRandomInteger(0, CAPTCHA_CHARSET.length - 1)),
  ).join("");

  return {
    code,
    characterRotations: Array.from({ length: CAPTCHA_LENGTH }, () => getRandomInteger(-20, 20)),
    characterOffsets: Array.from({ length: CAPTCHA_LENGTH }, () => getRandomInteger(-3, 3)),
    noiseLines: Array.from({ length: NOISE_LINE_COUNT }, () => ({
      top: getRandomInteger(10, 90),
      left: getRandomInteger(0, 65),
      width: getRandomInteger(35, 75),
      rotate: getRandomInteger(-35, 35),
    })),
  } satisfies CaptchaVisual;
}

async function fetchClientPayment(phone: string): Promise<ClientPaymentData> {
  const host = window.location.hostname;
  const url = `${API_BASE}/api/v1/public/get-client?phone=${encodeURIComponent(phone)}&host=${encodeURIComponent(host)}`;
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
  });

  if (res.status === 404 || res.status === 422) {
    throw new Error("not_found");
  }

  if (!res.ok) {
    throw new Error("error");
  }

  const json = (await res.json()) as ClientPaymentResponse;
  return json.data;
}

export default function PayContent() {
  const { t } = useTranslation();
  const [captcha, setCaptcha] = useState<CaptchaVisual>(INITIAL_CAPTCHA);
  const [isPending, setIsPending] = useState(false);
  const [clientData, setClientData] = useState<ClientPaymentData | null>(null);

  const schema = useMemo(
    () =>
      PayFormSchema.refine(
        (data) => data.captcha.trim().toUpperCase() === captcha.code,
        {
          message: "pay.captcha.errors.incorrect",
          path: ["captcha"],
        },
      ),
    [captcha.code],
  );

  const form = useForm<PayFormInput>({
    resolver: zodResolver(schema),
    defaultValues: { phone: "", captcha: "" },
    mode: "onSubmit",
  });

  const refreshCaptcha = useCallback(() => {
    setCaptcha(generateCaptcha());
    form.setValue("captcha", "");
    form.clearErrors("captcha");
  }, [form]);

  useEffect(() => {
    refreshCaptcha();
  }, [refreshCaptcha]);

  const handleSearchAgain = useCallback(() => {
    setClientData(null);
    form.reset();
    refreshCaptcha();
  }, [form, refreshCaptcha]);

  const onSubmit = async (data: PayFormInput) => {
    setIsPending(true);
    try {
      const result = await fetchClientPayment(data.phone);
      setClientData(result);
    } catch (err) {
      const key = err instanceof Error && err.message === "not_found"
        ? "pay.result.not_found"
        : "pay.result.error";
      toast({ title: t(key), variant: "destructive" });
      refreshCaptcha();
    } finally {
      setIsPending(false);
    }
  };

  if (clientData) {
    return (
      <div className="mx-auto w-full max-w-md space-y-2">
        <BkashPaymentResultNotice />
        <PayInvoice data={clientData} onSearchAgain={handleSearchAgain} />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-5">
      <BkashPaymentResultNotice />
      <div className="space-y-1.5 px-1">
        <h1 className="text-2xl font-bold tracking-tight">{t("pay.heading")}</h1>
        <p className="text-sm text-muted-foreground">{t("pay.subtitle")}</p>
      </div>
      <Card className="rounded-2xl">
        <CardContent className="p-5">
          <FormProvider {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
              <InputField
                name="phone"
                type="tel"
                label={{ labelText: "pay.phone.label" }}
                placeholder="pay.phone.placeholder"
                prefix={<Smartphone className="size-4" aria-hidden />}
              />

              <div className="space-y-1">
                <Label htmlFor="captcha">{t("pay.captcha.label")}</Label>
                <div className="flex items-start gap-2">
                  <div
                    role="img"
                    aria-label={t("pay.captcha.image_alt")}
                    className="relative flex h-9 w-28 shrink-0 select-none items-center justify-center overflow-hidden rounded-md border bg-muted"
                  >
                    {captcha.noiseLines.map((line, index) => (
                      <span
                        key={`line-${index}`}
                        className="pointer-events-none absolute h-px bg-foreground/35"
                        style={{
                          top: `${line.top}%`,
                          left: `${line.left}%`,
                          width: `${line.width}px`,
                          transform: `rotate(${line.rotate}deg)`,
                        }}
                      />
                    ))}
                    <p className="relative flex gap-1 font-mono text-xl font-bold tracking-[0.15em] text-foreground/90">
                      {captcha.code.split("").map((character, index) => (
                        <span
                          key={`${character}-${index}`}
                          style={{
                            transform: `translateY(${captcha.characterOffsets[index]}px) rotate(${captcha.characterRotations[index]}deg)`,
                          }}
                          className="inline-block"
                        >
                          {character}
                        </span>
                      ))}
                    </p>
                  </div>
                  <MyButton
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-9 shrink-0"
                    onClick={refreshCaptcha}
                    aria-label={t("pay.captcha.refresh")}
                    title={t("pay.captcha.refresh")}
                    icon={false}
                  >
                    <RefreshCw className="size-4" />
                  </MyButton>
                  <InputField
                    name="captcha"
                    placeholder="pay.captcha.placeholder"
                    className="min-w-0 flex-1"
                  />
                </div>
              </div>

              <MyButton
                type="submit"
                variant="default"
                size="lg"
                className="w-full"
                disabled={isPending}
                icon={false}
              >
                {isPending ? <Loader2 className="animate-spin" /> : null}
                {t("pay.submit")}
                {!isPending ? <ArrowRight /> : null}
              </MyButton>
            </form>
          </FormProvider>
        </CardContent>
      </Card>

      <p className="flex items-center gap-2 px-1 text-sm text-muted-foreground">
        <ShieldCheck className="size-4 shrink-0 text-primary" aria-hidden />
        {t("pay.secure_note")}
      </p>

      <MyButton
        url={HOME_PATH}
        variant="ghost"
        size="default"
        className="mx-auto flex w-fit"
        icon={false}
      >
        <ArrowLeft />
        {t("pay.back")}
      </MyButton>
    </div>
  );
}
