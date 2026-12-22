"use client";

import { FC, ReactNode, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { MyDialog } from "@/components/my-dialog";
import MyButton from "@/components/my-button";
import FormBuilder from "@/components/form-builder/form-builder";
import type { FieldConfig } from "@/components/form-builder/types";
import { HotspotSellFormSchema } from "@/components/hotspot-sales/hotspot-sale-type";

/** "Sell one voucher": the zone, one of its packages, and the customer's number if they give it. */
export const HotspotSellFormFieldSchema = (t: TFunction): FieldConfig[] => [
    {
        type: "dropdown",
        name: "zone_id",
        label: { labelText: "hotspot.voucher.batch.zone.label", mandatory: true },
        placeholder: "hotspot.voucher.batch.zone.placeholder",
        api: "/hotspot-vouchers/zones",
        valueMapping: { idKey: "id", labelKey: "name" },
    },
    {
        type: "dropdown",
        name: "package_id",
        label: { labelText: "hotspot.voucher.batch.package.label", mandatory: true },
        placeholder: "hotspot.voucher.batch.package.placeholder",
        dependsOn: {
            field: "zone_id",
            buildApi: (zoneId) => `/hotspot-vouchers/zones/${zoneId}/packages`,
        },
        valueMapping: {
            idKey: "id",
            labelKey: "name",
            formatLabel: (record) => t("hotspot.voucher.batch.package.option", { name: String(record.name), price: Number(record.price) }),
        },
    },
    {
        type: "text",
        name: "phone",
        label: { labelText: "hotspot.sale.sell.phone.label" },
        placeholder: "hotspot.sale.sell.phone.placeholder",
        className: "col-span-full",
    },
];

type Sold = { code: string; zone: string; package: string; price: number };

/**
 * Sells one voucher to a customer in front of the seller. After the save the code is shown
 * large, to read out or to write down: the sale is already in the books.
 */
const HotspotVoucherSellForm: FC<{ trigger?: ReactNode }> = ({ trigger }) => {
    const { t } = useTranslation();
    const fields = useMemo(() => HotspotSellFormFieldSchema(t), [t]);
    const queryClient = useQueryClient();
    const [open, setOpen] = useState(false);
    const [sold, setSold] = useState<Sold | null>(null);

    const showCode = (response: Record<string, unknown> | undefined) => {
        // The form refreshes the vouchers; a sale is also a line of the Sales page.
        void queryClient.invalidateQueries({ queryKey: ["hotspot-sales"] });
        if (typeof response?.code !== "string") return;
        const named = (value: unknown) => (value && typeof value === "object" && "name" in value ? String((value as { name: unknown }).name) : "");
        setSold({ code: response.code, zone: named(response.zone), package: named(response.package), price: Number(response.price ?? 0) });
    };

    return (
        <>
            <MyDialog
                size="lg"
                title="hotspot.sale.sell.title"
                trigger={
                    trigger ?? (
                        <MyButton action="create" variant="outline">
                            {t("hotspot.sale.sell.title")}
                        </MyButton>
                    )
                }
                open={open}
                onOpenChange={setOpen}
            >
                <FormBuilder
                    formSchema={fields}
                    grids={2}
                    api="/hotspot-vouchers/sell"
                    mode="create"
                    schema={HotspotSellFormSchema}
                    queryKey="hotspot-vouchers"
                    submitTitle="hotspot.sale.sell.submit"
                    onSuccess={showCode}
                />
            </MyDialog>
            {sold && (
                <MyDialog
                    size="sm"
                    title="hotspot.sale.sell.sold_title"
                    open
                    onOpenChange={(next) => {
                        if (!next) setSold(null);
                    }}
                >
                    <div className="space-y-3 text-center">
                        <p className="text-sm text-muted-foreground">
                            {t("hotspot.sale.sell.sold_for", { package: sold.package, zone: sold.zone, price: sold.price })}
                        </p>
                        <p className="font-mono text-3xl font-bold tracking-wider" data-testid="sold-code">
                            {sold.code}
                        </p>
                        <p className="text-sm text-muted-foreground">{t("hotspot.voucher.card.how_to")}</p>
                    </div>
                </MyDialog>
            )}
        </>
    );
};

export default HotspotVoucherSellForm;
