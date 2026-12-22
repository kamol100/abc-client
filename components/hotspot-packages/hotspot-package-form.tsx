"use client";

import { FC, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { MyDialog } from "@/components/my-dialog";
import FormBuilder from "@/components/form-builder/form-builder";
import FormTrigger from "@/components/form-trigger";
import HotspotPackageFormFieldSchema from "@/components/hotspot-packages/hotspot-package-form-schema";
import { HotspotPackageFormSchema, type RouterWarning } from "@/components/hotspot-packages/hotspot-package-type";

type Props = {
    mode?: "create" | "edit";
    /** Edit: the package's uuid is enough, the form loads the rest. */
    data?: { id: string };
    /** Controlled (from a row action): no trigger button of its own. */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
};

/** A new package is on sale in every zone, for one device, valid for one day. */
const NEW_PACKAGE = { validity_value: 1, validity_unit: "days", devices: 1, all_zones: true, status: true };

const HotspotPackageForm: FC<Props> = ({ mode = "create", data, open, onOpenChange }) => {
    const { t } = useTranslation();
    const fields = useMemo(() => HotspotPackageFormFieldSchema(), []);

    // The package is saved either way; a router that did not answer gets it at its next sync.
    const warnOfRoutersLeftBehind = (response: Record<string, unknown> | undefined) => {
        const warnings = (response?.router_warnings ?? []) as RouterWarning[];
        if (warnings.length > 0) {
            toast.warning(t("hotspot.package.router_warning", { routers: warnings.map((warning) => warning.network).join(", ") }));
        }
    };

    return (
        <MyDialog
            size="xl"
            title={mode === "create" ? "hotspot.package.create_title" : "hotspot.package.edit_title"}
            trigger={open === undefined ? <FormTrigger mode={mode} /> : undefined}
            open={open}
            onOpenChange={onOpenChange}
        >
            <FormBuilder
                formSchema={fields}
                grids={2}
                data={mode === "create" ? NEW_PACKAGE : data}
                api="/hotspot-packages"
                mode={mode}
                schema={HotspotPackageFormSchema}
                queryKey="hotspot-packages"
                onSuccess={warnOfRoutersLeftBehind}
            />
        </MyDialog>
    );
};

export default HotspotPackageForm;
