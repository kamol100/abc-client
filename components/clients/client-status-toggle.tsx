"use client";

import {
    ActivationInvoicePayload,
    ActivationInvoicePreview,
    activationPreview,
    rechargeRequired,
} from "@/components/clients/client-activation";
import ClientActivationInvoiceDialog from "@/components/clients/client-activation-invoice-dialog";
import ClientActivationRechargeDialog from "@/components/clients/client-activation-recharge-dialog";
import { ClientRow, getClientId } from "@/components/clients/client-type";
import { Switch } from "@/components/ui/switch";
import useApiMutation from "@/hooks/use-api-mutation";
import { FC, useRef, useState } from "react";

type Status = 0 | 1;

interface ClientStatusToggleProps {
    client: ClientRow;
}

/** A status this switch saved, shown until the list brings the row's new status. */
type SavedStatus = { clientId: string; from: Status; to: Status };

const ClientStatusToggle: FC<ClientStatusToggleProps> = ({ client }) => {
    const clientId = getClientId(client) ?? "";
    const rowStatus: Status = Number(client.status ?? 0) === 1 ? 1 : 0;
    const [saved, setSaved] = useState<SavedStatus | null>(null);
    const [preview, setPreview] = useState<ActivationInvoicePreview | null>(null);
    const [rechargeOpen, setRechargeOpen] = useState(false);
    const submitLock = useRef(false);

    // The row is the source of truth. A table cell is reused for another client when the
    // list is paged, sorted or filtered, and a status also changes outside this switch.
    const savedApplies = saved !== null && saved.clientId === clientId && saved.from === rowStatus;
    if (saved !== null && !savedApplies) {
        setSaved(null);
    }
    const status: Status = savedApplies ? saved.to : rowStatus;

    const { mutate, isPending } = useApiMutation<unknown, { status: Status; invoice?: ActivationInvoicePayload }>({
        url: `/client-status/${clientId}`,
        method: "PUT",
        invalidateKeys: "clients",
        successMessage: "client.status_updated",
        ignoreError: (error) => activationPreview(error) !== null || rechargeRequired(error),
        onSuccess: () => {
            setSaved({ clientId, from: rowStatus, to: status === 1 ? 0 : 1 });
            setPreview(null);
        },
        onError: (error) => {
            const next = activationPreview(error);
            if (next) setPreview(next);
            else if (rechargeRequired(error)) setRechargeOpen(true);
        },
    });

    const requestStatus = (next: Status, invoice?: ActivationInvoicePayload) => {
        if (submitLock.current || isPending) return;
        submitLock.current = true;
        mutate(
            invoice ? { status: next, invoice } : { status: next },
            { onSettled: () => { submitLock.current = false; } },
        );
    };

    return (
        <>
            <Switch
                checked={status === 1}
                onCheckedChange={() => requestStatus(status === 1 ? 0 : 1)}
                disabled={isPending || preview !== null || rechargeOpen}
            />
            {preview ? (
                <ClientActivationInvoiceDialog
                    preview={preview}
                    pending={isPending}
                    onOpenChange={(open) => {
                        if (!open && !isPending) setPreview(null);
                    }}
                    onSubmit={(values) => requestStatus(1, values)}
                />
            ) : null}
            {rechargeOpen ? (
                <ClientActivationRechargeDialog
                    client={client}
                    onOpenChange={setRechargeOpen}
                    onActivated={() => setSaved({ clientId, from: rowStatus, to: 1 })}
                />
            ) : null}
        </>
    );
};

export default ClientStatusToggle;
