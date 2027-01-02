"use client";

import { FieldValues } from "react-hook-form";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { FC, useState } from "react";
import {
  CLIENT_LINK_PERMISSION,
  phoneHoldersOf,
  type PhoneHolder,
} from "@/components/clients/linked/client-linked-type";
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

const ClientPhoneLinkDialog = dynamic(() => import("@/components/clients/linked/client-phone-link-dialog"), {
  ssr: false,
});

const CLIENT_IMAGE_KEYS = ["photo", "nid_front", "nid_back"] as const;

/**
 * A save the API refused because the phone number belongs to a client the new one can be linked
 * to: who has the number, and the form's own way to send the same save again.
 */
type PhoneLinkOffer = { holders: PhoneHolder[]; resubmit: (extraPayload: Record<string, unknown>) => void };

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
  const canLink = hasPermission(CLIENT_LINK_PERMISSION);
  // The offer stays while its dialog closes, so the dialog does not empty on the way out.
  const [linkOffer, setLinkOffer] = useState<PhoneLinkOffer | null>(null);
  const [linkOfferOpen, setLinkOfferOpen] = useState(false);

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
        billNewClient: Number(settings.create_invoice_billing_type_auto) === 1,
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
      // A phone number that belongs to a customer of the same owner: instead of the error, the
      // form offers to save this client as another connection of that customer.
      ignoreSubmitError={(error) => canLink && phoneHoldersOf(error).length > 0}
      onSubmitError={(error, _payload, { resubmit }) => {
        const holders = canLink ? phoneHoldersOf(error) : [];
        if (holders.length === 0) return;
        setLinkOffer({ holders, resubmit });
        setLinkOfferOpen(true);
      }}
      sectionSlots={{
        client_images: <ClientImageFields />,
      }}
      onClose={onClose ?? (() => router.push("/clients"))}
    />
  );

  const linkDialog = linkOffer && (
    <ClientPhoneLinkDialog
      open={linkOfferOpen}
      holders={linkOffer.holders}
      onCancel={() => setLinkOfferOpen(false)}
      // The same save again, as another connection of the customer that has the number. The
      // form saves it the way it saves any client; a second refusal comes back here.
      onConfirm={(holderId) => {
        setLinkOfferOpen(false);
        linkOffer.resubmit({ link_client: holderId });
      }}
    />
  );

  if (!showNotRechargedNotice) {
    return (
      <>
        {form}
        {linkDialog}
      </>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p
        role="note"
        className="rounded-md border border-border bg-muted/50 px-3 py-2 text-sm text-foreground"
      >
        {t("client.reseller_create_notice")}
      </p>
      {form}
      {linkDialog}
    </div>
  );
};

export default ClientForm;
