import { FieldConfig } from "../form-wrapper/form-builder-type";

export const CompanyFormFieldSchema = (mode: "create" | "edit"): FieldConfig[] => {
    const base = [
        {
            type: "text" as const,
            name: "name",
            label: { labelText: "company.name.label", mandatory: true },
            placeholder: "company.name.placeholder",
        },
        {
            type: "tel" as const,
            name: "phone",
            label: { labelText: "company.phone.label", mandatory: true },
            placeholder: "company.phone.placeholder",
        },
        {
            type: "text" as const,
            name: "domain",
            label: { labelText: "company.domain.label", mandatory: true },
            placeholder: "company.domain.placeholder",
        },
        {
            type: "email" as const,
            name: "email",
            label: { labelText: "company.email.label" },
            placeholder: "company.email.placeholder",
        },
        {
            type: "dropdown" as const,
            name: "status",
            label: { labelText: "company.status.label", mandatory: true },
            placeholder: "company.status.placeholder",
            options: [
                { value: "active", label: "common.active" },
                { value: "inactive", label: "common.inactive" },
            ],
        },
        {
            type: "dropdown" as const,
            name: "subscription_plan_id",
            label: { labelText: "company.subscription_plan.label", mandatory: true },
            placeholder: "company.subscription_plan.placeholder",
            api: "/dropdown-subscription-plans",
            valueKey: "subscription_plan",
            isClearable: false,
            valueMapping: {
                idKey: "id",
                labelKey: "name",
            },
        },
        {
            type: "textarea" as const,
            name: "address",
            label: { labelText: "company.address.label" },
            placeholder: "company.address.placeholder",
            rows: 2,
        },
    ];

    if (mode === "create") {
        return [
            ...base,
            {
                type: "text" as const,
                name: "username",
                label: { labelText: "company.username.label", mandatory: true },
                placeholder: "company.username.placeholder",
            },
            {
                type: "password" as const,
                name: "password",
                label: { labelText: "company.password.label", mandatory: true },
                placeholder: "company.password.placeholder",
                passwordPurpose: "new" as const,
            },
            {
                type: "password" as const,
                name: "confirm",
                label: { labelText: "company.confirm_password.label", mandatory: true },
                placeholder: "company.confirm_password.placeholder",
                passwordPurpose: "confirm" as const,
            },
        ];
    }

    return base;
};

export default CompanyFormFieldSchema;
