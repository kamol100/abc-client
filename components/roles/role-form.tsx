import { FC } from "react";
import { MyDialog } from "@/components/my-dialog";
import FormBuilder from "@/components/form-wrapper/form-builder";
import FormTrigger from "@/components/form-trigger";
import { RoleFormSchema, RoleRow } from "./role-type";
import RoleFormFieldSchema from "./role-form-schema";

type Props = {
    mode?: "create" | "edit";
    api?: string;
    method?: "GET" | "POST" | "PUT";
    /** Controlled (e.g. from a row action): no trigger button of its own. */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    data?: Partial<RoleRow> & { id: number };
};

const RoleForm: FC<Props> = ({
    mode = "create",
    api = "/roles",
    method = "POST",
    data = undefined,
    open,
    onOpenChange,
}) => {
    return (
        <MyDialog
            size="xl"
            title={mode === "create" ? "role.create_title" : "role.edit_title"}
            trigger={open === undefined ? <FormTrigger mode={mode} /> : undefined}
            open={open}
            onOpenChange={onOpenChange}
        >
            <FormBuilder
                formSchema={RoleFormFieldSchema()}
                grids={1}
                data={data}
                api={api}
                mode={mode}
                schema={RoleFormSchema}
                method={method}
                queryKey="roles"
                hydrateOnEdit="never"
            />
        </MyDialog>
    );
};

export default RoleForm;
