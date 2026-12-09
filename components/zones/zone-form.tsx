"use client";

import { FC } from "react";
import { MyDialog } from "@/components/my-dialog";
import FormBuilder from "@/components/form-wrapper/form-builder";
import { ZoneFormSchema, ZoneRow } from "@/components/zones/zone-type";
import ZoneFormFieldSchema from "@/components/zones/zone-form-schema";
import FormTrigger from "@/components/form-trigger";

type Props = {
    mode?: "create" | "edit";
    api?: string;
    method?: "GET" | "POST" | "PUT";
    data?: Partial<ZoneRow> & { id: number };
    /** Controlled (e.g. from a row action): no trigger button of its own. */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
};

const ZoneForm: FC<Props> = ({
    mode = "create",
    api = "/zones",
    method = "POST",
    data = undefined,
    open,
    onOpenChange,
}) => {
    return (
        <MyDialog
            size="xl"
            title={mode === "create" ? "zone.create_title" : "zone.edit_title"}
            trigger={open === undefined ? <FormTrigger mode={mode} /> : undefined}
            open={open}
            onOpenChange={onOpenChange}
        >
            <FormBuilder
                formSchema={ZoneFormFieldSchema()}
                grids={2}
                data={data}
                api={api}
                mode={mode}
                schema={ZoneFormSchema}
                method={method}
                queryKey="zones"
            />
        </MyDialog>
    );
};

export default ZoneForm;
