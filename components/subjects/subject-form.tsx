import { FC } from "react";
import { MyDialog } from "@/components/my-dialog";
import FormBuilder from "@/components/form-wrapper/form-builder";
import FormTrigger from "@/components/form-trigger";
import { SubjectFormSchema, SubjectRow } from "./subject-type";
import SubjectFormFieldSchema from "./subject-form-schema";

type Props = {
    mode?: "create" | "edit";
    api?: string;
    method?: "GET" | "POST" | "PUT";
    data?: Partial<SubjectRow> & { id: number };
    /** Controlled (e.g. a row action opens it): no trigger button of its own. */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
};

const SubjectForm: FC<Props> = ({
    mode = "create",
    api = "/subjects",
    method = "POST",
    data = undefined,
    open,
    onOpenChange,
}) => {
    return (
        <MyDialog
            size="xl"
            title={mode === "create" ? "subject.create_title" : "subject.edit_title"}
            trigger={open === undefined ? <FormTrigger mode={mode} /> : undefined}
            open={open}
            onOpenChange={onOpenChange}
        >
            <FormBuilder
                formSchema={SubjectFormFieldSchema()}
                grids={1}
                data={data}
                api={api}
                mode={mode}
                schema={SubjectFormSchema}
                method={method}
                queryKey="subjects"
            />
        </MyDialog>
    );
};

export default SubjectForm;
