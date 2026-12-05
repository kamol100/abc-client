"use client";

import { FC } from "react";
import { usePermissions } from "@/context/app-provider";
import { Eye } from "lucide-react";
import { RowActions } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import { ActivityLogChangesDialog } from "./activity-log-changes-dialog";
import type { ActivityLogRow } from "./activity-log-type";

type Props = {
    row: ActivityLogRow;
};

/** An activity log row's actions: view the changes, and delete (own owner's rows only). */
export const ActivityLogActionsCell: FC<Props> = ({ row }) => {
    const { hasPermission } = usePermissions();
    const changes = row.changes ?? {};

    return (
        <RowActions
            defaultStyle="icons"
            className="mr-3"
            actions={[
                {
                    key: "view",
                    label: "activity_log.view",
                    icon: Eye,
                    dialog: (state) => (
                        <ActivityLogChangesDialog changes={changes} updated_at={row.updated_at} {...state} />
                    ),
                },
                deleteRowAction({
                    permitted: hasPermission("activity-logs.delete"),
                    // The API only deletes rows of the user's own owner (see `deletable`).
                    visible: row.deletable !== false,
                    api_url: `/activity-logs/${row.id}`,
                    keys: "activities",
                    confirmMessage: "activity_log.delete_confirmation",
                    buttonText: "common.confirm_delete",
                }),
            ]}
        />
    );
};
