"use client";

import { FieldShell } from "@/components/form-builder/fields/field-shell";
import MyButton from "@/components/my-button";
import { paymentGatewayLogoFileError } from "@/components/payment-gateways/payment-gateway-type";
import useApiMutation from "@/hooks/use-api-mutation";
import { copyTextToClipboard, resolveApiAssetUrl } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";
import { Check, Copy, Loader2, Upload } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";

interface PaymentGatewayLogoFieldProps {
  /** Form path of the value: the logo's path from the upload, or "" without one. */
  name: string;
  /** API path of the gateways; the upload goes to `/{api}/logo`. */
  api?: string;
}

/** How long the copy button shows its tick. */
const COPIED_MS = 2000;

/**
 * The optional logo of a payment gateway, and its public link. The provider shows the logo on
 * its own payment page and fetches it by that link, so the link is there to copy and hand over.
 *
 * Choosing a file uploads it at once and keeps its path in the form; the gateway is given the
 * logo when the form is saved. Removing it only clears the form value: the API removes a logo
 * no gateway uses.
 */
export function PaymentGatewayLogoField({ name, api = "payment-gateways" }: PaymentGatewayLogoFieldProps) {
  const { t } = useTranslation();
  const { setValue } = useFormContext();
  const watched = useWatch({ name });
  const logo = typeof watched === "string" ? watched : "";
  const link = resolveApiAssetUrl(logo) ?? "";
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    setCopied(false);
  }, [link]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), COPIED_MS);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const upload = useApiMutation<{ logo: string }, FormData>({
    url: `/${api}/logo`,
    method: "POST",
    defaultErrorMessage: "payment_gateway.logo.upload_failed",
    onSuccess: (data) => {
      if (typeof data?.logo === "string" && data.logo !== "") {
        setValue(name, data.logo, { shouldDirty: true, shouldValidate: true });
      }
    },
  });
  const busy = upload.isPending;

  const uploadFile = (file: File | null) => {
    if (inputRef.current) inputRef.current.value = "";
    if (!file || busy) return;
    const error = paymentGatewayLogoFileError(file);
    if (error) {
      toast.error(t(`payment_gateway.logo.${error}`));
      return;
    }
    const body = new FormData();
    body.append("logo", file);
    upload.mutate(body);
  };

  const onDragOver = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    if (!busy) setDragging(true);
  };
  const onDrop = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setDragging(false);
    uploadFile(event.dataTransfer.files.item(0));
  };

  const copy = async () => {
    if (!link) return;
    if (await copyTextToClipboard(link)) {
      setCopied(true);
      toast.success(t("payment_gateway.logo.link_copied"));
    } else {
      toast.error(t("common.request_failed"));
    }
  };

  return (
    <FieldShell name={name} label={{ labelText: "payment_gateway.logo.label", tooltip: "payment_gateway.logo.hint" }}>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        data-testid="payment-gateway-logo-input"
        onChange={(event: ChangeEvent<HTMLInputElement>) => uploadFile(event.target.files?.item(0) ?? null)}
      />
      <div className="flex items-start gap-3">
        {/* One frame for both states, so choosing or removing a logo moves nothing around it. */}
        <div className="relative size-24 shrink-0">
          {logo ? (
            <>
              <div className="flex size-full items-center justify-center overflow-hidden rounded-md border bg-muted">
                {/* A plain img: the logo comes from the API host, like a company logo. */}
                {failed ? null : (
                  <img
                    src={link}
                    alt={t("payment_gateway.logo.label")}
                    className="size-full object-contain"
                    data-testid="payment-gateway-logo-image"
                    onError={() => setFailed(true)}
                  />
                )}
              </div>
              {/* The corner slot is positioned here: a button with a tooltip sits in a wrapper that would otherwise take a line. */}
              <div className="absolute right-1 top-1 z-10">
                <MyButton
                  type="button"
                  action="cancel"
                  size="icon"
                  variant="outline"
                  tooltip="payment_gateway.logo.remove"
                  aria-label={t("payment_gateway.logo.remove")}
                  className="size-6 bg-background"
                  onClick={() => setValue(name, "", { shouldDirty: true, shouldValidate: true })}
                />
              </div>
            </>
          ) : (
            <button
              type="button"
              disabled={busy}
              aria-label={t("payment_gateway.logo.choose")}
              onClick={() => inputRef.current?.click()}
              onDragEnter={onDragOver}
              onDragOver={onDragOver}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={cn(
                "flex size-full flex-col items-center justify-center gap-1 rounded-md border border-dashed bg-muted/40 px-1 text-center text-xs text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                dragging && "border-primary bg-muted",
                busy && "cursor-not-allowed opacity-70",
              )}
            >
              {busy ? <Loader2 className="size-5 animate-spin" /> : <Upload className="size-5" />}
              <span className="font-medium">{t(busy ? "payment_gateway.logo.uploading" : "payment_gateway.logo.choose")}</span>
            </button>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="text-sm font-medium">{t("payment_gateway.logo.link_label")}</p>
          {/* One height with and without a logo, so the form never jumps. */}
          <div className="flex min-h-11 items-center gap-2 rounded-md border px-3 py-1.5" data-testid="payment-gateway-logo-link-box">
            {link ? (
              <span className="flex-1 break-all font-mono text-xs" data-testid="payment-gateway-logo-link">
                {link}
              </span>
            ) : (
              <span className="flex-1 text-sm text-muted-foreground">{t("payment_gateway.logo.link_empty")}</span>
            )}
            <MyButton
              type="button"
              action="edit"
              icon={false}
              size="icon"
              variant="ghost"
              className="shrink-0"
              disabled={!link}
              onClick={() => void copy()}
              tooltip={copied ? "payment_gateway.logo.link_copied" : "payment_gateway.logo.copy_link"}
              aria-label={t("payment_gateway.logo.copy_link")}
              data-testid="payment-gateway-logo-copy"
            >
              {copied ? <Check className="h-4 w-4 text-primary" /> : <Copy className="h-4 w-4" />}
            </MyButton>
          </div>
          <p className="text-xs text-muted-foreground">{t("payment_gateway.logo.limits")}</p>
        </div>
      </div>
    </FieldShell>
  );
}

export default PaymentGatewayLogoField;
