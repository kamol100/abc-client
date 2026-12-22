"use client";

import { FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { useProfile } from "@/context/app-provider";
import { MyDialog } from "@/components/my-dialog";
import FormBuilder from "@/components/form-builder/form-builder";
import FormTrigger from "@/components/form-trigger";
import HotspotVoucherBatchFormFieldSchema from "@/components/hotspot-vouchers/hotspot-voucher-batch-form-schema";
import HotspotVoucherPrintDialog from "@/components/hotspot-vouchers/hotspot-voucher-print-dialog";
import { HotspotVoucherBatchFormSchema } from "@/components/hotspot-vouchers/hotspot-voucher-type";

/** A new batch: 50 cards with the easy-to-type codes. */
const NEW_BATCH = { quantity: 50, code_style: "digits" };

/** "Make vouchers": makes a batch, then opens its cards for printing. */
const HotspotVoucherBatchForm: FC = () => {
    const { t } = useTranslation();
    const { profile } = useProfile();
    const isReseller = Boolean(profile?.reseller);
    const fields = useMemo(() => HotspotVoucherBatchFormFieldSchema(t, isReseller), [t, isReseller]);
    const [open, setOpen] = useState(false);
    const [madeBatchId, setMadeBatchId] = useState<string | null>(null);

    const showCards = (response: Record<string, unknown> | undefined) => {
        // The vouchers exist either way; the ones the router missed are sent again from the batch list.
        if (typeof response?.push_error === "string") {
            toast.warning(t("hotspot.voucher.batch.push_warning", { error: response.push_error }));
        }
        if (typeof response?.id === "string") setMadeBatchId(response.id);
    };

    return (
        <>
            <MyDialog
                size="xl"
                title="hotspot.voucher.batch.create_title"
                trigger={<FormTrigger mode="create" />}
                open={open}
                onOpenChange={setOpen}
            >
                <FormBuilder
                    formSchema={fields}
                    grids={2}
                    data={NEW_BATCH}
                    api="/hotspot-voucher-batches"
                    mode="create"
                    schema={HotspotVoucherBatchFormSchema}
                    queryKey="hotspot-vouchers"
                    submitTitle="hotspot.voucher.batch.submit"
                    onSuccess={showCards}
                />
            </MyDialog>
            {madeBatchId && (
                <HotspotVoucherPrintDialog
                    batchId={madeBatchId}
                    open
                    onOpenChange={(next) => {
                        if (!next) setMadeBatchId(null);
                    }}
                />
            )}
        </>
    );
};

export default HotspotVoucherBatchForm;
