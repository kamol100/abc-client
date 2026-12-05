import { FC } from "react";
import { MyDialog } from "@/components/my-dialog";
import FormBuilder from "@/components/form-wrapper/form-builder";
import FormTrigger from "@/components/form-trigger";
import { ProductCategoryFormSchema, ProductCategoryRow } from "./product-category-type";
import ProductCategoryFormFieldSchema from "./product-category-form-schema";

type Props = {
    mode?: "create" | "edit";
    api?: string;
    method?: "GET" | "POST" | "PUT";
    data?: Partial<ProductCategoryRow> & { id: number };
    /** Controlled (e.g. a row action opens it): no trigger button of its own. */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
};

const ProductCategoryForm: FC<Props> = ({
    mode = "create",
    api = "/product-categories",
    method = "POST",
    data = undefined,
    open,
    onOpenChange,
}) => {
    return (
        <MyDialog
            size="xl"
            title={mode === "create" ? "product_category.create_title" : "product_category.edit_title"}
            trigger={open === undefined ? <FormTrigger mode={mode} /> : undefined}
            open={open}
            onOpenChange={onOpenChange}
        >
            <FormBuilder
                formSchema={ProductCategoryFormFieldSchema()}
                grids={1}
                data={data}
                api={api}
                mode={mode}
                schema={ProductCategoryFormSchema}
                method={method}
                queryKey="product-categories"
            />
        </MyDialog>
    );
};

export default ProductCategoryForm;
