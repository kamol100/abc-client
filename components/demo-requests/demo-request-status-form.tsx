"use client";

import { FC } from "react";
import { useTranslation } from "react-i18next";
import { MyDialog } from "@/components/my-dialog";
import FormBuilder from "@/components/form-wrapper/form-builder";
import {
    DemoRequestAdminEditFormSchema,
    DemoRequestRow,
} from "@/components/demo-requests/demo-request-type";
import DemoRequestAdminFormFieldSchema from "@/components/demo-requests/demo-request-admin-form-field-schema";
import FormTrigger from "@/components/form-trigger";

type Props = {
    row: DemoRequestRow;
    /** Controlled (e.g. from a row action): no trigger button of its own. */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
};

const DemoRequestStatusForm: FC<Props> = ({ row, open, onOpenChange }) => {
    const { t } = useTranslation();
    return (
        <MyDialog
            size="3xl"
            title="admin_demo_request.edit_title"
            trigger={open === undefined ? <FormTrigger mode="edit" aria-label={t("admin_demo_request.edit_title")} /> : undefined}
            open={open}
            onOpenChange={onOpenChange}
        >
            <FormBuilder
                formSchema={DemoRequestAdminFormFieldSchema()}
                grids={2}
                data={{
                    id: row.id,
                    full_name: row.full_name,
                    isp_name: row.isp_name,
                    email: row.email ?? "",
                    website: row.website ?? "",
                    phone: row.phone,
                    user_count: row.user_count ?? "",
                    whatsapp: row.whatsapp,
                    office_address: row.office_address ?? "",
                    terms_accepted: row.terms_accepted === true,
                    status: row.status,
                    username: row.username ?? "",
                    password: row.password ?? "",
                }}
                api="/demo-requests"
                mode="edit"
                schema={DemoRequestAdminEditFormSchema}
                method="PUT"
                queryKey="demo-requests,platform-referrals"
                hydrateOnEdit="never"
                successMessage="admin_demo_request.toast.updated"
            />
        </MyDialog>
    );
};

export default DemoRequestStatusForm;
