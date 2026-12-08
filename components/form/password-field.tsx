import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import InputField, { type InputFieldProps } from "@/components/form/input-field";
import { PasswordStrengthMeter } from "@/components/form/password-strength-meter";
import { useFieldControl } from "@/components/form-builder/fields/field-shell";

/**
 * "current": a password the user already has (login, current password).
 * "new": a password being set; shows the strength meter and the rule.
 * "confirm": the new password typed again.
 */
export type PasswordPurpose = "current" | "new" | "confirm";

type PasswordFieldProps = Omit<InputFieldProps, "type" | "prefix" | "suffix" | "autoComplete" | "addon"> & {
    purpose?: PasswordPurpose;
};

const AUTOCOMPLETE: Record<PasswordPurpose, string> = {
    current: "current-password",
    new: "new-password",
    confirm: "new-password",
};

/** A password input with a show/hide button. Pasting is allowed, so password managers work. */
export function PasswordField({ purpose = "current", ...props }: PasswordFieldProps) {
    const { t } = useTranslation();
    const [passwordVisible, setPasswordVisible] = useState(false);

    return (
        <InputField
            {...props}
            type={passwordVisible ? "text" : "password"}
            autoComplete={AUTOCOMPLETE[purpose]}
            addon={purpose === "new" ? <WatchedStrengthMeter name={props.name} control={props.control} /> : null}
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

function WatchedStrengthMeter({ name, control }: Pick<PasswordFieldProps, "name" | "control">) {
    const fieldControl = useFieldControl(control);
    const value = useWatch({ control: fieldControl, name });
    return <PasswordStrengthMeter password={typeof value === "string" ? value : ""} />;
}

export default PasswordField;
