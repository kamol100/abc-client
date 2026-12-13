import type { FieldValues } from "react-hook-form";
import { z } from "zod";
import type { FieldConfig } from "@/components/form-wrapper/form-builder-type";

/**
 * One account's "lock the dashboard when it expires" setting
 * (company_subscriptions.notice_lock_on_expiry): null follows the platform's
 * Expired rule, true always locks, false never locks.
 */
export const NOTICE_LOCK_CHOICES = ["default", "lock", "open"] as const;
export type NoticeLockChoice = (typeof NOTICE_LOCK_CHOICES)[number];

export const noticeLockSchema = z.enum(NOTICE_LOCK_CHOICES).optional();

export const noticeLockField: FieldConfig = {
  type: "dropdown",
  name: "notice_lock",
  label: { labelText: "subscription.notice_lock.label" },
  placeholder: "subscription.notice_lock.label",
  defaultValue: "default",
  options: NOTICE_LOCK_CHOICES.map((choice) => ({
    label: `subscription.notice_lock.${choice}`,
    value: choice,
  })),
};

export function noticeLockChoice(value: unknown): NoticeLockChoice {
  if (value === true) return "lock";
  if (value === false) return "open";
  return "default";
}

/** The row with its lock setting as a choice, for the edit form. */
export function withNoticeLockChoice<T extends { notice_lock_on_expiry?: unknown }>(row: T): T & { notice_lock: NoticeLockChoice } {
  return { ...row, notice_lock: noticeLockChoice(row.notice_lock_on_expiry) };
}

/** The payload with the choice sent as notice_lock_on_expiry (null, true or false). */
export function noticeLockPayload(values: FieldValues): FieldValues {
  const { notice_lock: choice, ...rest } = values;
  if (choice === undefined) return rest;
  return { ...rest, notice_lock_on_expiry: choice === "lock" ? true : choice === "open" ? false : null };
}
