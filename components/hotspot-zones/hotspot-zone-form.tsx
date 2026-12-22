"use client";

import { FC, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { MyDialog } from "@/components/my-dialog";
import FormBuilder from "@/components/form-builder/form-builder";
import FormTrigger from "@/components/form-trigger";
import HotspotZoneFormFieldSchema from "@/components/hotspot-zones/hotspot-zone-form-schema";
import { HotspotZoneEditSchema, HotspotZoneFormSchema } from "@/components/hotspot-zones/hotspot-zone-type";

type Props = {
    mode?: "create" | "edit";
    /** Edit: the zone's uuid is enough, the form loads the rest. */
    data?: { id: string };
    /** Controlled (from a row action): no trigger button of its own. */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
};

/** A new zone starts switched on, with the SMS of the code on and online sale off. */
const NEW_ZONE = { status: true, sms_code: true, online_sale: false };

const HotspotZoneForm: FC<Props> = ({ mode = "create", data, open, onOpenChange }) => {
    const { t } = useTranslation();
    const fields = useMemo(() => HotspotZoneFormFieldSchema(mode, t, data?.id), [mode, t, data?.id]);

    return (
        <MyDialog
            size="xl"
            title={mode === "create" ? "hotspot.zone.create_title" : "hotspot.zone.edit_title"}
            trigger={open === undefined ? <FormTrigger mode={mode} /> : undefined}
            open={open}
            onOpenChange={onOpenChange}
        >
            <FormBuilder
                formSchema={fields}
                grids={2}
                data={mode === "create" ? NEW_ZONE : data}
                api="/hotspot-zones"
                mode={mode}
                schema={mode === "create" ? HotspotZoneFormSchema : HotspotZoneEditSchema}
                queryKey="hotspot-zones"
            />
        </MyDialog>
    );
};

export default HotspotZoneForm;
