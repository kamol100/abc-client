"use client";

import { FC } from "react";
import { MyDialog } from "@/components/my-dialog";
import FormBuilder from "@/components/form-wrapper/form-builder";
import { getUserFormSchema, UserRow } from "@/components/users/user-type";
import UserFormSchema from "@/components/users/user-form-schema";
import FormTrigger from "@/components/form-trigger";

type Props = {
    mode?: "create" | "edit";
    api?: string;
    method?: "GET" | "POST" | "PUT";
    /** Controlled (e.g. from a row action): no trigger button of its own. */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    data?: Partial<UserRow> & { id: number };
};

const UserForm: FC<Props> = ({
    mode = "create",
    api = "/users",
    method = "POST",
    data = undefined,
    open,
    onOpenChange,
}) => {
    return (
        <MyDialog
            size="xl"
            title={mode === "create" ? "user.create_title" : "user.edit_title"}
            trigger={open === undefined ? <FormTrigger mode={mode} /> : undefined}
            open={open}
            onOpenChange={onOpenChange}
        >
            <FormBuilder
                formSchema={UserFormSchema({ mode })}
                grids={2}
                data={data}
                api={api}
                mode={mode}
                schema={getUserFormSchema(mode)}
                method={method}
                queryKey="users"
            />
        </MyDialog>
    );
};

export default UserForm;
