import { FC, type ReactNode } from "react";
import { TONE_STYLE, type HealthTone } from "@/components/system-health/system-health-model";
import { cn } from "@/lib/utils";

/**
 * A severity icon in a solid circle. Solid token pairs (background + its foreground) keep red,
 * yellow and blue readable in both themes; red text alone is too dark on the dark theme.
 */
export const ToneIcon: FC<{ tone: HealthTone; className?: string; iconClassName?: string }> = ({
  tone,
  className,
  iconClassName,
}) => {
  const style = TONE_STYLE[tone];
  const Icon = style.icon;
  return (
    <span className={cn("flex shrink-0 items-center justify-center rounded-full", style.solid, className ?? "size-8")}>
      <Icon className={cn(iconClassName ?? "size-4")} aria-hidden />
    </span>
  );
};

/** A short label (severity, "Missing", "Deleted", a count) on the solid tone colour. */
export const TonePill: FC<{ tone: HealthTone; children: ReactNode; className?: string }> = ({ tone, children, className }) => (
  <span
    className={cn(
      "inline-flex items-center rounded px-1.5 py-0.5 text-xs font-semibold leading-none",
      TONE_STYLE[tone].solid,
      className,
    )}
  >
    {children}
  </span>
);
