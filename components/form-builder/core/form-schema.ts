/**
 * Helpers that read a form's field config ("form schema").
 *
 * A form schema is either a flat list of fields, or a list of accordion sections that
 * each hold a list of fields. These helpers hide that difference from the rest of the
 * builder. Pure functions: no React, no form state.
 */
import type {
    AccordionSection,
    FieldConfig,
    FormFieldConfig,
} from "@/components/form-builder/types";

export type FormSchema = FormFieldConfig[] | AccordionSection[];

/** Every top-level field, whether the schema is a flat list or accordion sections. */
export const flattenFormSchema = (formSchema?: FormSchema): FormFieldConfig[] => {
    if (!formSchema?.length) return [];
    if ("form" in formSchema[0]) {
        return (formSchema as AccordionSection[]).flatMap((section) => section.form);
    }
    return formSchema as FormFieldConfig[];
};

/**
 * Every field that holds a value. Slots are left out, and a field array is replaced
 * by the fields of one of its rows.
 */
export const flattenFieldConfigs = (formSchema: FormSchema): FieldConfig[] => {
    const result: FieldConfig[] = [];
    for (const field of flattenFormSchema(formSchema)) {
        if (field.type === "fieldArray") {
            result.push(...field.itemFields);
        } else if (field.type !== "slot") {
            result.push(field);
        }
    }
    return result;
};

/** A field the user can see and fill: not hidden by permission, and not a slot. */
const isShownField = (field: FormFieldConfig): boolean =>
    field.permission !== false && field.type !== "slot";

/** The fields the user can see and fill. */
export const shownFields = (formSchema?: FormSchema): FormFieldConfig[] =>
    flattenFormSchema(formSchema).filter(isShownField);

/** A validation error on a value the form does not show, so no field can display it. */
export type HiddenFieldError = { name: string; message: string };

/**
 * The validation errors that no shown field can display: errors on values that are in
 * the form state (loaded from the API, or set by default) but have no shown field.
 * Without this, such an error blocks the save and the user sees nothing.
 */
export const hiddenFieldErrors = (
    errors: Record<string, unknown>,
    formSchema?: FormSchema,
): HiddenFieldError[] => {
    const shown = new Set(shownFields(formSchema).map((field) => field.name));
    return Object.entries(errors)
        .filter(([name, error]) => error != null && !shown.has(name))
        .map(([name, error]) => {
            const message = (error as { message?: unknown }).message;
            return { name, message: typeof message === "string" ? message : "" };
        });
};
