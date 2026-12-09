import { Check, Copy, Eye, EyeOff, ShieldCheck, WandSparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import InputField, { type InputFieldProps } from "@/components/form/input-field";
import { PasswordStrengthMeter } from "@/components/form/password-strength-meter";
import { useFieldControl } from "@/components/form-builder/fields/field-shell";
import MyButton from "@/components/my-button";
import { toast } from "@/hooks/use-toast";
import { generatePassword, generateSimplePassword } from "@/lib/auth/password-policy";
import { copyTextToClipboard } from "@/lib/helper/helper";

/**
 * "current": a password the user already has (login, current password).
 * "new": a password being set; shows the strength meter and the rule.
 * "confirm": the new password typed again.
 */
export type PasswordPurpose = "current" | "new" | "confirm";

type PasswordFieldProps = Omit<InputFieldProps, "type" | "prefix" | "suffix" | "autoComplete" | "addon"> & {
    purpose?: PasswordPurpose;
    /** Strong / simple password generators and a Copy button under the input, for a password an admin sets for someone else. */
    tools?: boolean;
};

const AUTOCOMPLETE: Record<PasswordPurpose, string> = {
    current: "current-password",
    new: "new-password",
    confirm: "new-password",
};

/** A password input with a show/hide button. Pasting is allowed, so password managers work. */
export function PasswordField({ purpose = "current", tools = false, ...props }: PasswordFieldProps) {
    const { t } = useTranslation();
    const [passwordVisible, setPasswordVisible] = useState(false);
    const meter = purpose === "new" ? <WatchedStrengthMeter name={props.name} control={props.control} /> : null;

    return (
        <InputField
            {...props}
            type={passwordVisible ? "text" : "password"}
            autoComplete={AUTOCOMPLETE[purpose]}
            addon={
                tools ? (
                    <>
                        <PasswordTools
                            name={props.name}
                            control={props.control}
                            disabled={props.disabled}
                            // A generated password is shown, so the admin can read it out or check what was copied.
                            onGenerated={() => setPasswordVisible(true)}
                        />
                        {meter}
                    </>
                ) : (
                    meter
                )
            }
            suffix={
                <button
                    type="button"
                    className="inline-flex items-center text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    onClick={() => setPasswordVisible((visible) => !visible)}
                    aria-label={t(passwordVisible ? "common.hide_password" : "common.show_password")}
                    aria-pressed={passwordVisible}
                >
                    {passwordVisible ? (
                        <EyeOff className="h-4 w-4" aria-hidden />
                    ) : (
                        <Eye className="h-4 w-4" aria-hidden />
                    )}
                </button>
            }
        />
    );
}

function PasswordTools({
    name,
    control,
    disabled,
    onGenerated,
}: Pick<PasswordFieldProps, "name" | "control" | "disabled"> & { onGenerated: () => void }) {
    const { t } = useTranslation();
    const { setValue } = useFormContext();
    const fieldControl = useFieldControl(control);
    const value = useWatch({ control: fieldControl, name });
    const password = typeof value === "string" ? value : "";
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (!copied) return;
        const timer = window.setTimeout(() => setCopied(false), 2000);
        return () => window.clearTimeout(timer);
    }, [copied]);

    const generate = (make: () => string) => {
        setValue(name, make(), { shouldDirty: true, shouldTouch: true, shouldValidate: true });
        setCopied(false);
        onGenerated();
    };

    const copy = async () => {
        if (!password) return;
        const ok = await copyTextToClipboard(password);
        setCopied(ok);
        toast({
            title: t(ok ? "password_policy.tools.copied" : "password_policy.tools.copy_failed"),
            variant: ok ? "default" : "destructive",
        });
    };

    return (
        <div className="flex flex-wrap gap-2 pt-1">
            <MyButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => generate(generatePassword)}
                disabled={disabled}
                tooltip={t("password_policy.tools.generate_strong_hint")}
            >
                <ShieldCheck aria-hidden />
                {t("password_policy.tools.generate_strong")}
            </MyButton>
            <MyButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => generate(generateSimplePassword)}
                disabled={disabled}
                tooltip={t("password_policy.tools.generate_simple_hint")}
            >
                <WandSparkles aria-hidden />
                {t("password_policy.tools.generate_simple")}
            </MyButton>
            <MyButton type="button" variant="outline" size="sm" onClick={copy} disabled={disabled || !password}>
                {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
                {t("password_policy.tools.copy")}
            </MyButton>
        </div>
    );
}

function WatchedStrengthMeter({ name, control }: Pick<PasswordFieldProps, "name" | "control">) {
    const fieldControl = useFieldControl(control);
    const value = useWatch({ control: fieldControl, name });
    return <PasswordStrengthMeter password={typeof value === "string" ? value : ""} />;
}

export default PasswordField;
