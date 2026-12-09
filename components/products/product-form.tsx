"use client";

import { FC } from "react";
import { useTranslation } from "react-i18next";
import { MyDialog } from "@/components/my-dialog";
import FormBuilder from "@/components/form-wrapper/form-builder";
import FormTrigger from "@/components/form-trigger";
import ProductFormFieldSchema from "@/components/products/product-form-schema";
import { ProductFormSchema, ProductRow } from "@/components/products/product-type";

type Props = {
    mode?: "create" | "edit";
    api?: string;
    method?: "GET" | "POST" | "PUT";
    data?: Partial<ProductRow> & { id: string };
    /** Controlled (e.g. a row action opens it): no trigger button of its own. */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
};

const ProductForm: FC<Props> = ({
    mode = "create",
    api = "/products",
    method = "POST",
    data = undefined,
    open,
    onOpenChange,
}) => {
    const { t } = useTranslation();
    return (
        <MyDialog
            size="xl"
            title={mode === "create" ? "product.create_title" : "product.edit_title"}
            trigger={open === undefined ? <FormTrigger mode={mode} aria-label={t(mode === "create" ? "product.create_title" : "product.edit_title")} /> : undefined}
            open={open}
            onOpenChange={onOpenChange}
        >
            <FormBuilder
                preventDuplicateSubmit
                formSchema={ProductFormFieldSchema()}
                grids={1}
                data={data}
                api={api}
                mode={mode}
                schema={ProductFormSchema}
                method={method}
                queryKey="products"
            />
        </MyDialog>
    );
};

export default ProductForm;
