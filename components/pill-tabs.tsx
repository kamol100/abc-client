"use client";

import type { LucideIcon } from "lucide-react";
import MyButton from "@/components/my-button";
import { cn } from "@/lib/utils";

type Props<T extends string> = {
  /** What the tabs choose between, for screen readers (already translated). */
  label: string;
  value: T;
  items: readonly { value: T; label: string; icon?: LucideIcon }[];
  onChange: (value: T) => void;
  className?: string;
};

/**
 * Tabs drawn as one rounded bar with the open tab raised. Arrow keys, Home and End move between
 * tabs. The labels are already translated.
 */
export default function PillTabs<T extends string>({ label, value, items, onChange, className }: Props<T>) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn("inline-flex max-w-full gap-1 overflow-x-auto rounded-lg bg-muted p-1", className)}
      onKeyDown={(event) => {
        const index = items.findIndex((item) => item.value === value);
        const next =
          event.key === "ArrowRight"
            ? (index + 1) % items.length
            : event.key === "ArrowLeft"
              ? (index + items.length - 1) % items.length
              : event.key === "Home"
                ? 0
                : event.key === "End"
                  ? items.length - 1
                  : -1;
        if (next < 0) return;
        event.preventDefault();
        const tab = event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next];
        tab?.focus();
        tab?.click();
      }}
    >
      {items.map(({ value: key, label: title, icon: Icon }) => (
        <MyButton
          key={key}
          type="button"
          unstyled
          role="tab"
          aria-selected={value === key}
          tabIndex={value === key ? 0 : -1}
          onClick={() => onChange(key)}
          className={cn(
            "h-9 shrink-0 rounded-md px-3.5 text-sm font-medium text-muted-foreground hover:text-foreground",
            value === key && "bg-background text-foreground shadow-sm hover:bg-background",
          )}
        >
          {Icon ? <Icon aria-hidden className="size-4" /> : null}
          {title}
        </MyButton>
      ))}
    </div>
  );
}
