import type { FieldConfig } from "@/components/form-wrapper/form-builder-type";

/** Every filter field refetches the list when it changes. */
export const ACTIVITY_LOG_WATCH_FIELDS = ["summary", "reseller_id", "log_name", "causer_id", "created_at"];

/**
 * Activity log filters. The reseller dropdown is left out for reseller staff,
 * who only ever see their own rows.
 */
export const ActivityLogFilterSchema = (showReseller: boolean): FieldConfig[] => {
    return [
        {
            type: "text",
            name: "summary",
            placeholder: "activity_log.summary.placeholder",
            watchForFilter: true,
        },
        ...(showReseller
            ? [
                {
                    type: "dropdown",
                    name: "reseller_id",
                    placeholder: "activity_log.reseller.label",
                    api: "/dropdown-resellers/company",
                    isClearable: true,
                } satisfies FieldConfig,
            ]
            : []),
        {
            type: "dropdown",
            name: "log_name",
            placeholder: "activity_log.subject.label",
            api: "/activity-logs/subjects",
            valueMapping: { idKey: "id", labelKey: "name" },
            isClearable: true,
        },
        {
            type: "dropdown",
            name: "causer_id",
            placeholder: "activity_log.action_by.label",
            api: "/activity-logs/causers",
            valueMapping: { idKey: "id", labelKey: "name" },
            isClearable: true,
        },
        {
            // One day, or a range (both days included).
            type: "dateRange",
            name: "created_at",
            placeholder: "activity_log.date.label",
            closeOnSelectDate: false,
        },
    ];
};

export default ActivityLogFilterSchema;
