import { cn } from "@/lib/utils";
import { Control, Controller, FieldValues, RegisterOptions } from "react-hook-form";
import { Switch as ShadcnSwitch } from "../ui/switch";
import type { LabelProps } from "@/components/form-builder/types";
import { FieldShell, useFieldControl, useFieldId } from "@/components/form-builder/fields/field-shell";

type SwitchProps = {
    name: string;
    label?: LabelProps;
    className?: string;
    onValueChange?: (value: boolean) => void;
    disabled?: boolean;
    control?: Control<FieldValues>;
    rules?: RegisterOptions;
    /**
     * Label above and the toggle centred in a row as tall as an input box, so it lines up
     * with the fields beside it in a form grid. Without it the label sits beside the toggle.
     */
    stacked?: boolean;
};

const Switch: React.FC<SwitchProps> = ({
    name,
    label,
    className,
    onValueChange,
    disabled = false,
    control: controlProp,
    rules,
    stacked = false,
}) => {
    const control = useFieldControl(controlProp);
    const id = `switch-${useFieldId(name)}`;

    return (
        <FieldShell
            name={name}
            label={label}
            labelFor={id}
            hideError
            className={cn(stacked ? "flex flex-col gap-1" : "flex flex-row gap-1", className)}
        >
            <div className={cn(stacked && "flex h-9 items-center")}>
                <Controller
                    name={name}
                    control={control}
                    rules={rules}
                    render={({ field: { value, onChange } }) => (
                        <ShadcnSwitch
                            id={id}
                            checked={!!value}
                            disabled={disabled}
                            onCheckedChange={(checked) => {
                                onChange(checked);
                                onValueChange?.(checked);
                            }}
                        />
                    )}
                />
            </div>
        </FieldShell>
    );
};

export default Switch;
