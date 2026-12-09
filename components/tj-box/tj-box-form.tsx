"use client";

import { FC } from "react";
import { MyDialog } from "@/components/my-dialog";
import FormBuilder from "@/components/form-wrapper/form-builder";
import FormTrigger from "@/components/form-trigger";
import { TjBoxFormSchema, TjBoxRow } from "./tj-box-type";
import TjBoxFormFieldSchema from "./tj-box-form-schema";

type Props = {
    mode?: "create" | "edit";
    api?: string;
    method?: "GET" | "POST" | "PUT";
    data?: Partial<TjBoxRow> & { id: number };
    /** Controlled (e.g. from a row action): no trigger button of its own. */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
};

const TjBoxForm: FC<Props> = ({
    mode = "create",
    api = "/tj-boxes",
    method = "POST",
    data = undefined,
    open,
    onOpenChange,
}) => {
    return (
        <MyDialog
            size="xl"
            title={mode === "create" ? "tj_box.create_title" : "tj_box.edit_title"}
            trigger={open === undefined ? <FormTrigger mode={mode} /> : undefined}
            open={open}
            onOpenChange={onOpenChange}
        >
            <FormBuilder
                formSchema={TjBoxFormFieldSchema()}
                grids={2}
                data={data}
                api={api}
                mode={mode}
                schema={TjBoxFormSchema}
                method={method}
                queryKey="tj-boxes"
            />
        </MyDialog>
    );
};

export default TjBoxForm;
