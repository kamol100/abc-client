"use client";

import MyButton from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import { SelectInput } from "@/components/controls/select-input";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { clientPackageOptionLabel } from "@/components/client-packages/client-package-option-label";
import { ClientRow, getClientId } from "@/components/clients/client-type";
import { resellerPackagesApi } from "@/components/clients/reseller-package-api";
import useApiMutation from "@/hooks/use-api-mutation";
import { ArrowRightLeft } from "lucide-react";
import { FC, useState } from "react";
import { useTranslation } from "react-i18next";

interface ClientSwitchDialogProps {
    client: ClientRow;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

function selectedId(value: unknown): number | null {
    if (typeof value === "number" && Number.isInteger(value) && value > 0) {
        return value;
    }
    if (typeof value === "string" && value.trim() !== "") {
        const parsed = Number(value);
        if (Number.isInteger(parsed) && parsed > 0) return parsed;
    }
    return null;
}

const ClientSwitchDialog: FC<ClientSwitchDialogProps> = ({
    client,
    open,
    onOpenChange,
}) => {
    const { t } = useTranslation();
    const clientId = getClientId(client) ?? "";

    const [chosenReseller, setChosenReseller] = useState<number | string | null>(null);
    // The client leaves its old owner's package: it goes on one of the new reseller's.
    const [chosenPackage, setChosenPackage] = useState<number | string | null>(null);

    const { mutateAsync, isPending } = useApiMutation<unknown, { reseller_id: number; package_id: number }>({
        url: `/clients/${clientId}/switch-reseller`,
        method: "POST",
        invalidateKeys: "clients,reseller-clients",
        successMessage: "client.switch_reseller.success",
        defaultErrorMessage: "client.switch_reseller.failed",
    });

    const resellerId = selectedId(chosenReseller);
    const packageId = selectedId(chosenPackage);
    const networkId = client.network_id ?? client.network?.id ?? null;

    const handleSubmit = async (close: () => void) => {
        if (resellerId === null || packageId === null) return;
        await mutateAsync({ reseller_id: resellerId, package_id: packageId });
        close();
    };

    const handleOpenChange = (value: boolean) => {
        if (!value) {
            setChosenReseller(null);
            setChosenPackage(null);
        }
        onOpenChange(value);
    };

    return (
        <MyDialog
            open={open}
            onOpenChange={handleOpenChange}
            size="sm"
            loading={isPending}
            footer={({ close, loading }) => (
                <>
                    <MyButton
                        action="cancel"
                        variant="outline"
                        size="default"
                        onClick={close}
                        disabled={loading}
                        title="common.cancel"
                    />
                    <MyButton
                        action="move"
                        variant="default"
                        size="default"
                        icon
                        onClick={() => handleSubmit(close)}
                        disabled={loading || resellerId === null || packageId === null}
                        loading={loading}
                        title="client.switch_reseller.submit"
                    />
                </>
            )}
        >
            <div className="space-y-4">
                <div className="flex flex-col items-center text-center gap-4">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
                        <ArrowRightLeft className="h-8 w-8 text-primary" />
                    </div>
                    <div className="space-y-1">
                        <DialogTitle className="text-center">
                            {t("client.switch_reseller.title")}
                        </DialogTitle>
                        <DialogDescription className="text-center">
                            {t("client.switch_reseller.description")}
                        </DialogDescription>
                    </div>
                </div>

                <div className="border-t pt-3 space-y-1 text-sm text-muted-foreground">
                    <p>
                        <span className="font-medium text-foreground">
                            {t("client.name.label")}:
                        </span>{" "}
                        {client.name}
                    </p>
                    <p>
                        <span className="font-medium text-foreground">
                            {t("client.pppoe_username.label")}:
                        </span>{" "}
                        {client.pppoe_username ?? "—"}
                    </p>
                    <p>
                        <span className="font-medium text-foreground">
                            {t("client.phone.label")}:
                        </span>{" "}
                        {client.phone ?? "—"}
                    </p>
                </div>
                <div className="my-2">
                    <div className="mb-1">
                        <SelectInput
                            id="reseller_id"
                            value={chosenReseller}
                            onChange={(value) => {
                                setChosenReseller(Array.isArray(value) ? null : value);
                                // Another reseller has other packages.
                                setChosenPackage(null);
                            }}
                            label={{ labelText: t("client.switch_reseller.reseller.label") }}
                            api="/dropdown-resellers/company"
                            placeholder="client.switch_reseller.reseller.placeholder"
                            isClearable
                        />
                    </div>
                    {/* Always in the dialog, off until a reseller is chosen, so the dialog keeps its height. */}
                    <div className="mb-1 mt-3">
                        <SelectInput
                            key={resellerId ?? "none"}
                            id="package_id"
                            value={chosenPackage}
                            onChange={(value) => setChosenPackage(Array.isArray(value) ? null : value)}
                            label={{ labelText: t("client.switch_reseller.package.label") }}
                            api={resellerId === null ? undefined : resellerPackagesApi(resellerId, networkId)}
                            options={resellerId === null ? [] : undefined}
                            formatLabel={clientPackageOptionLabel}
                            placeholder={
                                resellerId === null
                                    ? "client.switch_reseller.package.choose_reseller_first"
                                    : "client.switch_reseller.package.placeholder"
                            }
                            isDisabled={resellerId === null}
                            isClearable
                        />
                    </div>
                </div>
            </div>
        </MyDialog>
    );
};

export default ClientSwitchDialog;
