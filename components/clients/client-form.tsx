"use client";

import { FieldValues } from "react-hook-form";
import { useRouter } from "next/navigation";
import { FC } from "react";
import AccordionFormBuilder from "@/components/form-wrapper/accordion-form-builder";
import ClientImageFields from "@/components/clients/client-image-fields";
import ClientFormFieldSchema from "@/components/clients/client-form-schema";
import { ClientFormSchema, type ClientRow } from "@/components/clients/client-type";
import { usePermissions, useProfile, useSettings } from "@/context/app-provider";
import { useTranslation } from "react-i18next";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";

type Props = {
  mode?: "create" | "edit";
  api?: string;
  method?: "GET" | "POST" | "PUT";
  data?: Partial<ClientRow>;
  /** Inside a drawer on the client details page: called instead of going to the client list. */
  onClose?: () => void;
};

const CLIENT_IMAGE_KEYS = ["photo", "nid_front", "nid_back"] as const;

function omitClientImages(values: FieldValues): FieldValues {
  const payload = { ...values };
  for (const key of CLIENT_IMAGE_KEYS) {
    delete payload[key];
  }
  return payload;
}

const ClientForm: FC<Props> = ({
  mode = "create",
  api = "/clients",
  method = "POST",
  data,
  onClose,
}) => {
  const router = useRouter();
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const { settings, updateSettings } = useSettings();
  const { profile } = useProfile();
  const isResellerUser = Boolean(profile?.reseller);
  const showNotRechargedNotice = mode === "create" && isResellerUser;
  const denied = mode === "create" ? !hasPermission("clients.create") : !hasPermission("clients.edit");
  // The "client next ID" setting; null while that setting is not set.
  const { data: nextSidResponse } = useApiQuery<ApiResponse<{ sid: number | null }>>({
    queryKey: ["clients", "next-sid"],
    url: "client-next-sid",
    pagination: false,
    enabled: mode === "create",
  });
  const nextSid = nextSidResponse?.data?.sid ?? undefined;

  if (denied) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        {t("subscription.feature_not_in_plan")}
      </p>
    );
  }

  const form = (
    <AccordionFormBuilder
      formSchema={ClientFormFieldSchema({
        mode,
        // Only the number: the "client SID prefix" is not shown here.
        nextSid,
        paymentDeadline: settings.payment_deadline,
        canEditTerminationDate: hasPermission("clients.update-termination-date"),
        isResellerUser,
      })}
      grids={2}
      data={data}
      api={api}
      mode={mode}
      schema={ClientFormSchema}
      method={method}
      queryKey="clients"
      fullPage={!onClose}
      actionButtonClass="justify-center"
      transformPayload={omitClientImages}
      // The API moved the setting forward; keep the loaded settings (settings page) the same.
      onSuccess={() => {
        if (mode === "create" && nextSid !== undefined) updateSettings({ client_next_id: nextSid + 1 });
      }}
      sectionSlots={{
        client_images: <ClientImageFields />,
      }}
      onClose={onClose ?? (() => router.push("/clients"))}
    />
  );

  if (!showNotRechargedNotice) return form;

  return (
    <div className="flex flex-col gap-3">
      <p
        role="note"
        className="rounded-md border border-border bg-muted/50 px-3 py-2 text-sm text-foreground"
      >
        {t("client.reseller_create_notice")}
      </p>
      {form}
    </div>
  );
};

export default ClientForm;
