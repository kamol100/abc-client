import { FC } from "react";
import { MyDialog } from "@/components/my-dialog";
import FormBuilder from "@/components/form-wrapper/form-builder";
import FormTrigger from "@/components/form-trigger";
import { ExpenseTypeFormSchema, ExpenseTypeRow } from "./expense-type-type";
import ExpenseTypeFormFieldSchema from "./expense-type-form-schema";

type Props = {
    mode?: "create" | "edit";
    api?: string;
    method?: "GET" | "POST" | "PUT";
    data?: Partial<ExpenseTypeRow> & { id: number };
    /** Controlled (e.g. a table row action): no trigger button of its own. Omit for the usual edit button. */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
};

const ExpenseTypeForm: FC<Props> = ({
    mode = "create",
    api = "/expense-types",
    method = "POST",
    data = undefined,
    open,
    onOpenChange,
}) => {
    return (
        <MyDialog
            size="xl"
            title={mode === "create" ? "expense_type.create_title" : "expense_type.edit_title"}
            trigger={open === undefined ? <FormTrigger mode={mode} /> : undefined}
            open={open}
            onOpenChange={onOpenChange}
        >
            <FormBuilder
                formSchema={ExpenseTypeFormFieldSchema()}
                grids={1}
                data={data}
                api={api}
                mode={mode}
                schema={ExpenseTypeFormSchema}
                method={method}
                queryKey="expense-types"
            />
        </MyDialog>
    );
};

export default ExpenseTypeForm;
