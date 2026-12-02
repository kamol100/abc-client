"use client";

import { useFetch } from "@/app/actions";
import { ClientRow, getClientId } from "@/components/clients/client-type";
import { ResellerRechargeDialog } from "@/components/wallets/reseller-recharge";
import { FC } from "react";

interface ClientActivationRechargeDialogProps {
    client: ClientRow;
    onOpenChange: (open: boolean) => void;
    onActivated: () => void;
}

/** Reseller staff: an expired client is switched on only together with a recharge, in one request. */
const ClientActivationRechargeDialog: FC<ClientActivationRechargeDialogProps> = ({
    client,
    onOpenChange,
    onActivated,
}) => (
    <ResellerRechargeDialog
        client={client}
        open
        onOpenChange={onOpenChange}
        title="client.activation.recharge_title"
        description="client.activation.recharge_description"
        submitLabel="client.activation.recharge_submit"
        successMessage="client.activation.recharged"
        submit={({ days }) =>
            useFetch({
                url: `/client-status/${getClientId(client) ?? ""}`,
                method: "PUT",
                data: { status: 1, recharge: { days } },
            })
        }
        onRecharged={onActivated}
    />
);

export default ClientActivationRechargeDialog;
