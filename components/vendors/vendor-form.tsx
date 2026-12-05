"use client";

import { FC } from "react";
import { MyDialog } from "@/components/my-dialog";
import FormBuilder from "@/components/form-wrapper/form-builder";
import { VendorFormSchema, VendorRow } from "@/components/vendors/vendor-type";
import VendorFormFieldSchema from "@/components/vendors/vendor-form-schema";
import FormTrigger from "@/components/form-trigger";

type Props = {
    mode?: "create" | "edit";
    api?: string;
    method?: "GET" | "POST" | "PUT";
    /** Controlled (e.g. from a row action): no trigger button of its own. */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    data?: Partial<VendorRow> & { id: number };
};

const VendorForm: FC<Props> = ({
    mode = "create",
    api = "/vendors",
    method = "POST",
    data = undefined,
    open,
    onOpenChange,
}) => {
    return (
        <MyDialog
            size="xl"
            title={mode === "create" ? "vendor.create_title" : "vendor.edit_title"}
            trigger={open === undefined ? <FormTrigger mode={mode} /> : undefined}
            open={open}
            onOpenChange={onOpenChange}
        >
            <FormBuilder
                formSchema={VendorFormFieldSchema()}
                grids={2}
                data={data}
                api={api}
                mode={mode}
                schema={VendorFormSchema}
                method={method}
                queryKey="vendors"
            />
        </MyDialog>
    );
};

export default VendorForm;
