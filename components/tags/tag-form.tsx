import { FC } from "react";
import { MyDialog } from "@/components/my-dialog";
import FormBuilder from "@/components/form-wrapper/form-builder";
import FormTrigger from "@/components/form-trigger";
import { TagFormSchema, TagRow } from "./tag-type";
import TagFormFieldSchema from "./tag-form-schema";

type Props = {
    mode?: "create" | "edit";
    api?: string;
    method?: "GET" | "POST" | "PUT";
    data?: Partial<TagRow> & { id: number };
    /** Controlled (e.g. a row action opens it): no trigger button of its own. */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
};

const TagForm: FC<Props> = ({
    mode = "create",
    api = "/tags",
    method = "POST",
    data = undefined,
    open,
    onOpenChange,
}) => {
    return (
        <MyDialog
            size="xl"
            title={mode === "create" ? "tag.create_title" : "tag.edit_title"}
            trigger={open === undefined ? <FormTrigger mode={mode} /> : undefined}
            open={open}
            onOpenChange={onOpenChange}
        >
            <FormBuilder
                formSchema={TagFormFieldSchema()}
                grids={1}
                data={data}
                api={api}
                mode={mode}
                schema={TagFormSchema}
                method={method}
                queryKey="tags"
            />
        </MyDialog>
    );
};

export default TagForm;
