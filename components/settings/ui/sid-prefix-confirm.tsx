"use client";

/**
 * The question asked before a "client SID prefix" is saved: does the new prefix
 * (or its removal) apply to new clients only, or to every existing client too?
 *
 * `confirmApply(prefix)` opens the window and resolves with the choice, or with
 * null when it is cancelled. "all" makes the API update existing clients in the
 * background. Used by the settings page and the reseller settings dialog.
 */

import { useCallback, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { MyDialog } from "@/components/my-dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

/** Sent beside `settings` in POST /company/settings. */
export const SID_PREFIX_APPLY_FIELD = "client_sid_prefix_apply";

export type SidPrefixApply = "new" | "all";

const CHOICES: SidPrefixApply[] = ["new", "all"];

type Pending = { prefix: string; resolve: (choice: SidPrefixApply | null) => void };

export function useSidPrefixConfirm(): {
  confirmApply: (prefix: unknown) => Promise<SidPrefixApply | null>;
  dialog: ReactNode;
} {
  const { t } = useTranslation();
  const [pending, setPending] = useState<Pending | null>(null);
  const [choice, setChoice] = useState<SidPrefixApply>("new");
  // Kept after the window closes, so its text does not change while it fades out.
  const lastPrefix = useRef("");

  const confirmApply = useCallback((prefix: unknown) => {
    const text = prefix === null || prefix === undefined ? "" : String(prefix).trim();
    lastPrefix.current = text;
    setChoice("new");
    return new Promise<SidPrefixApply | null>((resolve) => setPending({ prefix: text, resolve }));
  }, []);

  const answer = (value: SidPrefixApply | null) => {
    pending?.resolve(value);
    setPending(null);
  };

  const prefix = pending?.prefix ?? lastPrefix.current;
  const mode = prefix === "" ? "remove" : "set";

  const dialog = (
    <MyDialog
      open={pending !== null}
      onOpenChange={(open) => {
        if (!open) answer(null);
      }}
      size="md"
      title={`settings.sid_prefix_confirm.${mode}.title`}
      titleValues={{ prefix }}
      description={`settings.sid_prefix_confirm.${mode}.description`}
      confirmText="common.confirm"
      cancelText="common.cancel"
      onConfirm={() => answer(choice)}
      onCancel={() => answer(null)}
    >
      <RadioGroup
        value={choice}
        aria-label={t(`settings.sid_prefix_confirm.${mode}.title`, { prefix })}
        className="flex flex-col gap-3"
        onValueChange={(value) => {
          if (value === "new" || value === "all") setChoice(value);
        }}
      >
        {CHOICES.map((value) => (
          <label
            key={value}
            htmlFor={`sid-prefix-apply-${value}`}
            className="flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm has-[[data-state=checked]]:border-primary"
          >
            <RadioGroupItem id={`sid-prefix-apply-${value}`} value={value} className="mt-0.5" />
            <span className="min-w-0">
              <span className="block font-medium text-foreground">{t(`settings.sid_prefix_confirm.${mode}.${value}`)}</span>
              <span className="mt-0.5 block text-muted-foreground">
                {t(`settings.sid_prefix_confirm.${mode}.${value}_hint`)}
              </span>
            </span>
          </label>
        ))}
      </RadioGroup>
    </MyDialog>
  );

  return { confirmApply, dialog };
}
