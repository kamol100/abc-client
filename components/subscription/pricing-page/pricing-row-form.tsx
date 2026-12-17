"use client";

import { z } from "zod";
import FormBuilder from "@/components/form-wrapper/form-builder";
import type { FieldConfig } from "@/components/form-wrapper/form-builder-type";
import { MyDialog } from "@/components/my-dialog";
import type { PricingRow, PricingRowGroup } from "@/components/subscription/pricing-page/pricing-rows-type";

const label = (message: string) => z.string().trim().min(1, { message }).max(150, { message: "pricing_rows.form.label_too_long" });

export const PricingRowFormSchema = z.object({
  label_en: label("pricing_rows.form.label_en_required"),
  label_bn: label("pricing_rows.form.label_bn_required"),
  group: z.enum(["feature", "addon"]),
});

export type PricingRowFormValues = z.infer<typeof PricingRowFormSchema>;

const FIELDS: FieldConfig[] = [
  {
    type: "text",
    name: "label_en",
    label: { labelText: "pricing_rows.form.label_en", mandatory: true },
    placeholder: "pricing_rows.form.label_en_placeholder",
  },
  {
    type: "text",
    name: "label_bn",
    label: { labelText: "pricing_rows.form.label_bn", mandatory: true },
    placeholder: "pricing_rows.form.label_bn_placeholder",
  },
  {
    type: "radio",
    name: "group",
    label: { labelText: "pricing_rows.form.group" },
    direction: "row",
    defaultValue: "feature",
    options: [
      { label: "pricing_rows.group.feature", value: "feature" },
      { label: "pricing_rows.group.addon", value: "addon" },
    ],
  },
];

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The row being edited; none: a new row. */
  row?: PricingRow | null;
  /** Saves into the editor's draft; the table is sent to the server by its own Save. */
  onSave: (values: PricingRowFormValues) => void;
};

/** Add or edit one row of the comparison table: both labels and its group. */
export default function PricingRowForm({ open, onOpenChange, row, onSave }: Props) {
  const mode = row ? "edit" : "create";
  return (
    <MyDialog
      size="md"
      title={row ? "pricing_rows.form.edit_title" : "pricing_rows.form.add_title"}
      description="pricing_rows.form.description"
      open={open}
      onOpenChange={onOpenChange}
    >
      <FormBuilder
        key={row?.id ?? "new"}
        formSchema={FIELDS}
        schema={PricingRowFormSchema}
        grids={1}
        mode={mode}
        data={row ? { label_en: row.label_en, label_bn: row.label_bn, group: row.group satisfies PricingRowGroup } : { group: "feature" }}
        submitTitle={row ? "pricing_rows.form.save_row" : "pricing_rows.form.add_row"}
        successMessage=""
        skipInvalidate
        reserveErrorSpace
        onSubmit={(payload) => {
          onSave(PricingRowFormSchema.parse(payload));
          onOpenChange(false);
          return payload;
        }}
      />
    </MyDialog>
  );
}
