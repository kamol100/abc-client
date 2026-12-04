"use client";

import { FC } from "react";
import { MyDrawer } from "@/components/my-drawer";
import ClientForm from "@/components/clients/client-form";

/** The client edit form in a drawer over the client details page; saving refreshes the page behind it. */
const ClientEditDrawer: FC<{
    clientId: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}> = ({ clientId, open, onOpenChange }) => (
    <MyDrawer
        open={open}
        onOpenChange={onOpenChange}
        title="client.edit_title"
        side="right"
        size="full"
        // Phone: the whole screen. Wider: a panel that leaves the page visible behind it.
        className="w-screen lg:w-[min(64rem,85vw)]"
    >
        {open && <ClientForm mode="edit" data={{ id: clientId }} onClose={() => onOpenChange(false)} />}
    </MyDrawer>
);

export default ClientEditDrawer;
