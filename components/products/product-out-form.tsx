"use client";

import { FC, ReactNode, useMemo } from "react";
import { usePermissions } from "@/context/app-provider";
import ProductFeedback from "@/components/products/product-feedback";
import { useRouter } from "next/navigation";
import { useFormContext, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import FormBuilder from "@/components/form-wrapper/form-builder";
import { FormFieldConfig } from "@/components/form-wrapper/form-builder-type";
import { defaultProductOutLine } from "@/components/products/product-out-lines";
import ProductOutFormFieldSchema from "@/components/products/product-out-form-schema";
import { resolveProductInProductId } from "@/components/products/product-in-type";
import {
    ProductOutFormSchema,
    ProductOutFormState,
} from "@/components/products/product-out-type";
import { formatMoney, toNumber } from "@/lib/helper/helper";

type ProductOutFormProps = {
    mode?: "create" | "edit";
    data?: Record<string, unknown>;
    productId?: string;
    /** Inside a dialog for this client (numeric id): the client is fixed and its field is hidden. */
    clientId?: number;
    /** Dialog use: called instead of going to the product list. */
    onClose?: () => void;
    onSuccess?: () => void;
};

type ProductOutContentProps = {
    formSchema: FormFieldConfig[];
    renderField: (field: FormFieldConfig) => ReactNode;
    hideClient?: boolean;
};

const defaultValues: ProductOutFormState = {
    out_date: undefined,
    received_by: 0,
    client_id: null,
    create_invoice: 0,
    note: "",
    product: [{ ...defaultProductOutLine }],
};

const ProductOutTotals: FC = () => {
    const { t } = useTranslation();
    const { control } = useFormContext<ProductOutFormState>();
    const lines = useWatch({
        control,
        name: "product",
    }) ?? [];

    const totals = useMemo(() => {
        const quantity = lines.reduce((sum, line) => sum + toNumber(line.quantity), 0);
        const discount = lines.reduce((sum, line) => sum + toNumber(line.discount), 0);
        const total = lines.reduce((sum, line) => sum + toNumber(line.total_price), 0);
        return {
            quantity,
            discount,
            total,
            subTotal: total + discount,
        };
    }, [lines]);

    return (
        <div className="rounded-md border p-4 space-y-2 bg-muted/20">
            <p className="text-sm font-semibold">{t("product_out.totals.title")}</p>
            <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                    {t("product_out.totals.total_quantity")}
                </span>
                <span className="font-semibold">{formatMoney(totals.quantity)}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                    {t("product_out.totals.sub_total")}
                </span>
                <span className="font-semibold">৳{formatMoney(totals.subTotal)}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                    {t("product_out.totals.discount")}
                </span>
                <span className="font-semibold">৳{formatMoney(totals.discount)}</span>
            </div>
            <div className="flex items-center justify-between text-sm border-t pt-2">
                <span className="font-medium">{t("product_out.totals.total_amount")}</span>
                <span className="font-semibold">৳{formatMoney(totals.total)}</span>
            </div>
        </div>
    );
};

const ProductOutFormContent: FC<ProductOutContentProps> = ({
    formSchema,
    renderField,
    hideClient = false,
}) => {
    const fieldMap = useMemo(() => {
        const map = new Map<string, FormFieldConfig>();
        for (const field of formSchema) map.set(field.name, field);
        return map;
    }, [formSchema]);

    const field = (name: string) => {
        const config = fieldMap.get(name);
        return config ? renderField(config) : null;
    };

    return (
        <div className="space-y-4">
            <div className="rounded-md border p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {field("out_date")}
                    {field("received_by")}
                    {!hideClient && field("client_id")}
                </div>
                <div>{field("create_invoice")}</div>

                {field("product")}
                <ProductOutTotals />
                <div>{field("note")}</div>
            </div>
        </div>
    );
};

const ProductOutForm: FC<ProductOutFormProps> = ({ mode = "create", data, productId, clientId, onClose, onSuccess }) => {
    const router = useRouter();
    const { hasPermission } = usePermissions();
    const formSchema = ProductOutFormFieldSchema();
    const formData = useMemo(() => {
        if (mode === "edit" && data) return data;

        const createDefaults = {
            ...defaultValues,
            out_date: new Date(),
            ...(clientId !== undefined ? { client_id: clientId } : {}),
        };
        const selectedProductId = resolveProductInProductId(productId);
        if (selectedProductId === 0) return createDefaults;

        return {
            ...createDefaults,
            product: [
                {
                    ...defaultValues.product[0],
                    product_id: selectedProductId,
                },
            ],
        };
    }, [data, mode, productId, clientId]);
    const embedded = clientId !== undefined;

    if (!hasPermission("products-out.create")) return <ProductFeedback denied />;

    return (
        <div className="w-full">
            <FormBuilder
                preventDuplicateSubmit
                key={mode === "edit" ? "edit" : String(resolveProductInProductId(productId))}
                formSchema={formSchema}
                grids={3}
                data={formData}
                api="/products-out"
                mode={mode}
                schema={ProductOutFormSchema}
                method="POST"
                queryKey="products,products-out"
                fullPage={!embedded}
                actionButtonClass="justify-end"
                onClose={onClose ?? (() => router.push("/products"))}
                onSuccess={onSuccess}
            >
                {(renderField) => (
                    <ProductOutFormContent
                        formSchema={formSchema}
                        renderField={renderField}
                        hideClient={embedded}
                    />
                )}
            </FormBuilder>
        </div>
    );
};

export default ProductOutForm;
