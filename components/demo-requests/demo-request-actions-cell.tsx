"use client";

import { FC } from "react";
import { Edit, Eye, Plus } from "lucide-react";
import { usePermissions } from "@/context/app-provider";
import DemoRequestStatusForm from "@/components/demo-requests/demo-request-status-form";
import { DemoRequestViewDialog } from "@/components/demo-requests/demo-request-view-dialog";
import type { DemoRequestRow } from "@/components/demo-requests/demo-request-type";
import { ReferralCaptureForm } from "@/components/referrals/referral-form";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";

type Props = {
    row: DemoRequestRow;
};

/** A demo request row's actions (⚙ → Row actions on the demo requests list). */
const DemoRequestActionsCell: FC<Props> = ({ row }) => {
    const { hasPermission } = usePermissions();

    const actions: RowAction[] = [
        {
            key: "attribute_referral",
            label: "referral.actions.attribute",
            icon: Plus,
            showLabel: true,
            permitted: hasPermission("platform-referrals.attribute"),
            // Only before the request has become a company.
            visible: row.company_id == null,
            dialog: (state) => <ReferralCaptureForm assisted demoId={row.id} {...state} />,
        },
        {
            key: "edit",
            label: "admin_demo_request.edit_title",
            icon: Edit,
            permitted: hasPermission("demo-requests.edit"),
            dialog: (state) => <DemoRequestStatusForm row={row} {...state} />,
        },
        {
            key: "view",
            label: "admin_demo_request.view",
            icon: Eye,
            permitted: hasPermission("demo-requests.show"),
            dialog: (state) => <DemoRequestViewDialog demoRequestId={row.id} {...state} />,
        },
        deleteRowAction({
            permitted: hasPermission("demo-requests.delete"),
            api_url: `/demo-requests/${row.id}`,
            keys: "demo-requests",
            confirmMessage: "admin_demo_request.delete_confirmation",
            buttonText: "common.confirm_delete",
        }),
    ];

    return <RowActions actions={actions} defaultStyle="icons" className="mr-3" />;
};

export default DemoRequestActionsCell;
