import { FormFieldConfig } from "@/components/form-wrapper/form-builder-type";

// The same fields for a company and for a reseller: each prints its own support number on its receipts.
const CompanyProfileFormFieldSchema = (): FormFieldConfig[] => [
  {
    type: "text",
    name: "name",
    label: {
      labelText: "company_profile.name.label",
      mandatory: true,
    },
    placeholder: "company_profile.name.placeholder",
  },
  {
    type: "tel",
    name: "phone",
    label: {
      labelText: "company_profile.phone.label",
    },
    placeholder: "company_profile.phone.placeholder",
  },
  {
    type: "tel",
    name: "support_phone",
    label: {
      labelText: "company_profile.support_phone.label",
    },
    placeholder: "company_profile.support_phone.placeholder",
  },
  {
    type: "email",
    name: "email",
    label: {
      labelText: "company_profile.email.label",
    },
    placeholder: "company_profile.email.placeholder",
  },
  {
    type: "textarea",
    name: "address",
    label: {
      labelText: "company_profile.address.label",
    },
    placeholder: "company_profile.address.placeholder",
    rows: 3,
  },
];

export default CompanyProfileFormFieldSchema;
