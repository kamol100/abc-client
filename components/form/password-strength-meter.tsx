import { Check, Circle } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
    PASSWORD_MAX_LENGTH,
    PASSWORD_MIN_LENGTH,
    PASSWORD_REQUIREMENTS,
    PASSWORD_STRENGTH_LABELS,
    meetsRequirement,
    passwordStrength,
    type PasswordStrength,
} from "@/lib/auth/password-policy";
import { cn } from "@/lib/utils";

const BAR_COLOR: Record<PasswordStrength, string> = {
    0: "bg-destructive",
    1: "bg-destructive/60",
    2: "bg-success/50",
    3: "bg-success/80",
    4: "bg-success",
};

type PasswordStrengthMeterProps = {
    password: string;
    className?: string;
};

/**
 * Bars, a label and the rule's checklist under a new password. It always takes the
 * same height, typed or not, so the form under it never moves.
 */
export function PasswordStrengthMeter({ password, className }: PasswordStrengthMeterProps) {
    const { t } = useTranslation();
    const empty = password.length === 0;
    const strength = passwordStrength(password);
    // An empty field shows no bars; a typed password that breaks the rule shows one red bar.
    const filled = empty ? 0 : Math.max(strength, 1);

    return (
        <div className={cn("flex flex-col gap-1.5 pt-1", className)} aria-live="polite">
            <div className="flex items-center gap-2">
                <div className="grid flex-1 grid-cols-4 gap-1" aria-hidden>
                    {[1, 2, 3, 4].map((bar) => (
                        <span
                            key={bar}
                            className={cn(
                                "h-1 rounded-full transition-colors",
                                bar <= filled ? BAR_COLOR[strength] : "bg-muted",
                            )}
                        />
                    ))}
                </div>
                <span className="w-24 shrink-0 text-right text-xs text-muted-foreground">
                    {empty ? " " : t(PASSWORD_STRENGTH_LABELS[strength])}
                </span>
            </div>
            <ul className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
                {PASSWORD_REQUIREMENTS.map((requirement) => {
                    const met = !empty && meetsRequirement(password, requirement);
                    const Icon = met ? Check : Circle;
                    return (
                        <li
                            key={requirement}
                            className={cn(
                                "flex items-center gap-1",
                                met ? "text-success" : "text-muted-foreground",
                            )}
                        >
                            <Icon className={cn("shrink-0", met ? "h-3 w-3" : "h-2 w-2")} aria-hidden />
                            {t(`password_policy.requirements.${requirement}`, {
                                min: PASSWORD_MIN_LENGTH,
                                max: PASSWORD_MAX_LENGTH,
                            })}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

export default PasswordStrengthMeter;
