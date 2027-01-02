import { createElement } from "react";
import { AccordionSection } from "@/components/form-wrapper/form-builder-type";
import { clientPackageOptionLabel } from "@/components/client-packages/client-package-option-label";
import { paymentDeadlineSetting } from "@/components/settings/core/values";
import { CLIENT_TYPE_CORPORATE, CLIENT_TYPE_HOME, isCorporateClient } from "@/components/clients/client-kind";
import { networkPackagesApi } from "@/components/clients/network-packages-api";
import ClientInvoicePeriodField, { INVOICE_PERIOD_FULL_MONTH } from "@/components/clients/client-invoice-period-field";

/** The PPPoE username and password are shown only for a client that has a PPPoE user. */
const hasPppoeUser = { field: "type", when: (value: unknown) => !isCorporateClient(value) };

export const clientImageFields = [
  {
    name: "photo",
    label: "client.images.photo.label",
    hint: "client.images.photo.hint",
    aspect: "aspect-[85/54]",
  },
  {
    name: "nid_front",
    label: "client.images.nid_front.label",
    hint: "client.images.nid_front.hint",
    aspect: "aspect-[85/54]",
  },
  {
    name: "nid_back",
    label: "client.images.nid_back.label",
    hint: "client.images.nid_back.hint",
    aspect: "aspect-[85/54]",
  },
] as const;

export type ClientImageFieldName = (typeof clientImageFields)[number]["name"];

type Props = {
  mode?: "create" | "edit";
  nextSid?: number;
  paymentDeadline?: unknown;
  /** "clients.update-termination-date": without it the field is hidden (the API ignores it too). */
  canEditTerminationDate?: boolean;
  /** Reseller staff: a new client always starts inactive (the API sets it), so no status field. */
  isResellerUser?: boolean;
  /**
   * The "Create invoice for billing type auto" setting: a new active auto client gets its first
   * internet bill, and the form asks whether it is for the full month or the rest of the month.
   */
  billNewClient?: boolean;
};

const paymentTermOptions = Array.from({ length: 12 }, (_, i) => ({
  value: String(i + 1),
  label: String(i + 1),
}));

const invoiceDayOptions = Array.from({ length: 31 }, (_, i) => {
  const day = i + 1;
  const label = day < 10 ? `0${day}` : String(day);
  return { value: label, label };
});

const paymentDeadlineOptions = Array.from({ length: 32 }, (_, i) => {
  const label = i === 0 ? "client.payment_date.none" : i < 10 ? `0${i}` : String(i);
  return { value: String(i), label };
});

export const ClientFormFieldSchema = ({
  mode = "create",
  nextSid,
  paymentDeadline,
  canEditTerminationDate = false,
  isResellerUser = false,
  billNewClient = false,
}: Props): AccordionSection[] => {
  return [
    {
      name: "common.basic_information",
      form: [
        // Home: a PPPoE user, created on the MikroTik. Corporate: a static IP line with no
        // PPPoE user, so it has no username or password to type (the API generates its Client ID).
        {
          type: "dropdown",
          name: "type",
          label: { labelText: "client.type.label" },
          placeholder: "client.type.placeholder",
          options: [
            { value: CLIENT_TYPE_HOME, label: "client.type.home" },
            { value: CLIENT_TYPE_CORPORATE, label: "client.type.corporate" },
          ],
          defaultValue: CLIENT_TYPE_HOME,
          isClearable: false,
        },
        {
          type: "text",
          name: "name",
          label: { labelText: "client.name.label", mandatory: true },
          placeholder: "client.name.placeholder",
        },
        {
          type: "text",
          name: "pppoe_username",
          label: {
            labelText: "client.pppoe_username.label",
            mandatory: true,
            ...(mode === "create" && nextSid != null
              ? {
                labelTrailing: "client.pppoe_username.next_sid",
                labelTrailingValues: { sid: nextSid },
              }
              : {}),
          },
          placeholder: "client.pppoe_username.placeholder",
          visibleWhen: hasPppoeUser,
        },
        {
          type: "text",
          name: "pppoe_password",
          label: { labelText: "client.pppoe_password.label", mandatory: true },
          placeholder: "client.pppoe_password.placeholder",
          visibleWhen: hasPppoeUser,
        },
        {
          type: "tel",
          name: "phone",
          label: { labelText: "client.phone.label", mandatory: true },
          placeholder: "client.phone.placeholder",
        },
        {
          type: "text",
          name: "ip_address",
          label: { labelText: "client.ip_address.label" },
          placeholder: "client.ip_address.placeholder",
        },
        {
          type: "text",
          name: "discount",
          label: { labelText: "client.discount.label" },
          placeholder: "client.discount.placeholder",
        },
        // Two columns, filled row by row: the discount, the extra charge and its reason are kept
        // one under another in the right column, so the charge and its reason read as a pair.
        {
          type: "radio",
          name: "welcome_notification",
          label: { labelText: "client.welcome_notification.label" },
          direction: "row",
          defaultValue: "1",
          options: [
            { label: "common.yes", value: "1" },
            { label: "common.no", value: "0" },
          ],
        },
        {
          type: "number",
          name: "extra_charge",
          label: { labelText: "client.extra_charge.label", tooltip: "client.extra_charge.description" },
          placeholder: "client.extra_charge.placeholder",
        },
        {
          type: "dropdown",
          name: "payment_deadline",
          label: { labelText: "client.payment_date.label" },
          placeholder: "client.payment_date.placeholder",
          options: paymentDeadlineOptions,
          defaultValue: String(paymentDeadlineSetting(paymentDeadline)),
        },
        {
          type: "text",
          name: "charge_reason",
          label: { labelText: "client.charge_reason.label", tooltip: "client.charge_reason.description" },
          placeholder: "client.charge_reason.placeholder",
        },
        {
          type: "dropdown",
          name: "payment_term",
          label: { labelText: "client.payment_term.label" },
          placeholder: "client.payment_term.placeholder",
          defaultValue: paymentTermOptions[0].value,
          options: paymentTermOptions,
        },
        {
          type: "dropdown",
          name: "invoice_day",
          label: { labelText: "client.invoice_date.label" },
          placeholder: "client.invoice_date.placeholder",
          defaultValue: invoiceDayOptions[0].value,
          options: invoiceDayOptions,
        },
        {
          type: "radio",
          name: "billing_term",
          label: { labelText: "client.billing_term.label" },
          direction: "row",
          defaultValue: "prepaid",
          options: [
            { label: "common.prepaid", value: "prepaid" },
            { label: "common.postpaid", value: "postpaid" },
          ],
        },
        {
          type: "radio",
          name: "billing_type",
          label: { labelText: "client.billing_type.label" },
          direction: "row",
          defaultValue: "auto",
          options: [
            { label: "common.auto", value: "auto" },
            { label: "common.manual", value: "manual" },
            { label: "common.no_invoice_this_month", value: "no_invoice_this_month" },
          ],
        },
        {
          type: "dropdown",
          name: "zone_id",
          label: { labelText: "client.zone.label" },
          placeholder: "client.zone.placeholder",
          api: "/dropdown-zones",
          valueKey: "zone",
          valueMapping: { idKey: "id", labelKey: "name" },
        },
        {
          type: "dropdown",
          name: "sub_zone_id",
          label: { labelText: "client.sub_zone.label" },
          placeholder: "client.sub_zone.placeholder",
          api: "/dropdown-sub-zones",
          valueKey: "sub_zone",
          valueMapping: { idKey: "id", labelKey: "name" },
        },
        {
          type: "dropdown",
          name: "network_id",
          label: { labelText: "client.network.label", mandatory: true },
          placeholder: "client.network.placeholder",
          api: "/dropdown-networks",
          valueKey: "network",
          valueMapping: { idKey: "id", labelKey: "name" },
        },
        {
          type: "dropdown",
          name: "package_id",
          label: { labelText: "client.package.label", mandatory: true },
          placeholder: "client.package.placeholder",
          valueKey: "package",
          valueMapping: { idKey: "id", labelKey: "name", formatLabel: clientPackageOptionLabel },
          // Only the chosen network's packages; another network clears the package (the API
          // refuses a package of another network too).
          dependsOn: {
            field: "network_id",
            buildApi: networkPackagesApi,
            resetOnChange: true,
          },
        },
        // The first internet bill of a new client, when the company bills new auto clients. A reseller's
        // new client starts inactive and gets no bill. Hidden, it holds the default (full month).
        {
          type: "custom",
          name: "invoice_period",
          className: "col-span-full",
          permission: mode === "create" && !isResellerUser && billNewClient,
          visibleWhen: {
            all: [{ field: "package_id" }, { field: "billing_type", equals: "auto" }, { field: "status", equals: 1 }],
            resetValue: INVOICE_PERIOD_FULL_MONTH,
          },
          render: ({ name }) => createElement(ClientInvoicePeriodField, { name }),
        },
        {
          type: "dropdown",
          name: "device_id",
          label: { labelText: "client.device.label" },
          placeholder: "client.device.placeholder",
          api: "/dropdown-devices",
          valueKey: "device",
          valueMapping: { idKey: "id", labelKey: "name" },
        },
        {
          type: "dropdown",
          name: "status",
          label: { labelText: "client.status.label" },
          placeholder: "client.status.placeholder",
          permission: mode === "create" && !isResellerUser,
          options: [
            { value: 1, label: "common.active" },
            { value: 0, label: "common.inactive" },
          ],
          defaultValue: 1,
        },
        {
          type: "geolocation",
          name: "client_location",
          latitudeName: "adr_latitude",
          longitudeName: "adr_longitude",
          latitudeLabel: { labelText: "client.latitude.label" },
          longitudeLabel: { labelText: "client.longitude.label" },
          latitudePlaceholder: "client.latitude.placeholder",
          longitudePlaceholder: "client.longitude.placeholder",
          getLocationLabel: "client.get_current_location",
          getLocationSuccess: "client.get_location_success",
          getLocationError: "client.get_location_error",
          className: "col-span-full",
        },
        {
          type: "textarea",
          name: "current_address",
          label: { labelText: "client.current_address.label" },
          placeholder: "client.current_address.placeholder",
          rows: 2,
        },
        {
          type: "textarea",
          name: "note",
          label: { labelText: "client.note.label" },
          placeholder: "client.note.placeholder",
          rows: 2,
        },
      ],
    },
    {
      name: "common.connectivity_information",
      form: [
        {
          type: "dropdown",
          name: "cable_type",
          label: { labelText: "client.cable_type.label" },
          placeholder: "client.cable_type.placeholder",
          options: [
            { value: "UTP", label: "client.cable_type.options.utp" },
            { value: "FIBER", label: "client.cable_type.options.fiber" },
          ],
        },
        {
          type: "number",
          name: "cable_length",
          label: { labelText: "client.cable_length.label" },
          placeholder: "client.cable_length.placeholder",
        },
        {
          type: "dropdown",
          name: "connection_mode",
          label: { labelText: "client.connection_mode.label" },
          placeholder: "client.connection_mode.placeholder",
          options: [
            { value: "1", label: "common.active" },
            { value: "0", label: "common.inactive" },
          ],
        },
        {
          type: "dropdown",
          name: "connection_type",
          label: { labelText: "client.connection_type.label" },
          placeholder: "client.connection_type.placeholder",
          options: [
            { value: "1", label: "client.connection_type.shared" },
            { value: "2", label: "client.connection_type.dedicated" },
          ],
          defaultValue: "1",
        },
        {
          type: "text",
          name: "mac_address",
          label: { labelText: "client.mac_address.label" },
          placeholder: "client.mac_address.placeholder",
        },
        {
          type: "date",
          name: "termination_date",
          label: { labelText: "client.termination_date.label" },
          placeholder: "client.termination_date.placeholder",
          permission: canEditTerminationDate,
        },
      ],
    },
    {
      name: "common.advance_information",
      form: [
        {
          type: "text",
          name: "father_name",
          label: { labelText: "client.father_name.label" },
          placeholder: "client.father_name.placeholder",
        },
        {
          type: "text",
          name: "occupation",
          label: { labelText: "client.occupation.label" },
          placeholder: "client.occupation.placeholder",
        },
        {
          type: "email",
          name: "email",
          label: { labelText: "client.email.label" },
          placeholder: "client.email.placeholder",
        },
        {
          type: "textarea",
          name: "permanent_address",
          label: { labelText: "client.permanent_address.label" },
          placeholder: "client.permanent_address.placeholder",
          rows: 2,
        },
        {
          type: "dropdown",
          name: "upazila_id",
          label: { labelText: "client.upazila.label" },
          placeholder: "client.upazila.placeholder",
          api: "/dropdown-upazilas",
        },
        {
          type: "date",
          name: "connection_date",
          label: { labelText: "client.connection_date.label" },
          placeholder: "client.connection_date.placeholder",
        },
        {
          type: "text",
          name: "fund",
          label: { labelText: "client.fund.label" },
          placeholder: "client.fund.placeholder",
        },
        {
          type: "slot",
          name: "client_images",
          slot: "client_images",
          className: "col-span-full",
        },
      ],
    },
  ];
};

export default ClientFormFieldSchema;
