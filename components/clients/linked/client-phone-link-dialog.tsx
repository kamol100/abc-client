"use client";

import { Link2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { connectionIdentity, type PhoneHolder } from "@/components/clients/linked/client-linked-type";
import MyButton from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import { cn } from "@/lib/utils";

interface Props {
    open: boolean;
    /** The clients that already have the phone number. Kept while the dialog closes. */
    holders: PhoneHolder[];
    onCancel: () => void;
    /** Save again, linked to this client. The dialog's owner closes it and saves. */
    onConfirm: (holderId: string) => void;
}

/**
 * The client form's answer to "this phone number is already used": the number belongs to a
 * customer of the same owner, so the connection being saved can be linked to that customer and
 * share the number.
 */
export default function ClientPhoneLinkDialog({ open, holders, onCancel, onConfirm }: Props) {
    const { t } = useTranslation();
    const [selected, setSelected] = useState("");
    const first = holders[0]?.id ?? "";

    useEffect(() => {
        setSelected(first);
    }, [first]);

    return (
        <MyDialog
            open={open}
            onOpenChange={(next) => {
                if (!next) onCancel();
            }}
            size="lg"
            title="client.link.phone_used_title"
            description="client.link.phone_used_description"
            footer={() => (
                <>
                    <MyButton
                        action="cancel"
                        variant="outline"
                        size="default"
                        onClick={onCancel}
                        title={t("common.cancel")}
                    />
                    <MyButton
                        action="save"
                        variant="default"
                        size="default"
                        onClick={() => onConfirm(selected || first)}
                        disabled={!(selected || first)}
                        data-testid="client-phone-link-confirm"
                    >
                        <Link2 aria-hidden />
                        {t("client.link.link_and_save")}
                    </MyButton>
                </>
            )}
        >
            <ul className="flex flex-col gap-2" role="radiogroup" aria-label={t("client.link.phone_used_title")}>
                {holders.map((holder) => {
                    const checked = (selected || first) === holder.id;
                    const identity = connectionIdentity(holder);
                    return (
                        <li key={holder.id}>
                            <label
                                className={cn(
                                    "flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm",
                                    checked && "border-primary bg-muted/40",
                                )}
                            >
                                <input
                                    type="radio"
                                    name="client-phone-link-holder"
                                    className="mt-1 h-4 w-4 accent-[hsl(var(--primary))]"
                                    checked={checked}
                                    onChange={() => setSelected(holder.id)}
                                />
                                <span className="flex min-w-0 flex-col">
                                    <span className="truncate font-semibold">{holder.name}</span>
                                    {identity && (
                                        <span className="truncate font-mono text-xs text-muted-foreground">{identity}</span>
                                    )}
                                    {holder.current_address && (
                                        <span className="truncate text-xs text-muted-foreground">
                                            {holder.current_address}
                                        </span>
                                    )}
                                </span>
                            </label>
                        </li>
                    );
                })}
            </ul>
        </MyDialog>
    );
}
