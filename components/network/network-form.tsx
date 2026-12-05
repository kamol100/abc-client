import { FC } from "react";
import { MyDialog } from "@/components/my-dialog";
import FormBuilder from "@/components/form-wrapper/form-builder";
import FormTrigger from "@/components/form-trigger";
import NetworkFormFieldSchema from "./network-form-schema";
import { NetworkFormSchema, NetworkRow } from "./network-type";

type Props = {
  mode?: "create" | "edit";
  api?: string;
  method?: "GET" | "POST" | "PUT";
  data?: Partial<NetworkRow> & { id: number };
  /** Controlled (e.g. from a row action): no trigger button of its own. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

const NetworkForm: FC<Props> = ({
  mode = "create",
  api = "/networks",
  method = "POST",
  data = undefined,
  open,
  onOpenChange,
}) => {
  return (
    <MyDialog
      size="3xl"
      title={mode === "create" ? "network.create_title" : "network.edit_title"}
      trigger={open === undefined ? <FormTrigger mode={mode} /> : undefined}
      open={open}
      onOpenChange={onOpenChange}
    >
      <FormBuilder
        formSchema={NetworkFormFieldSchema()}
        grids={2}
        data={data}
        api={api}
        mode={mode}
        schema={NetworkFormSchema}
        method={method}
        queryKey="networks"
      />
    </MyDialog>
  );
};

export default NetworkForm;
