"use client";

import { useTranslation } from "react-i18next";
import { SelectBox } from "@/components/controls/select-box";
import { parseAssignees, platformQueryKey } from "@/components/platform-support/admin/inbox-model";
import { supportQueryRetry } from "@/components/platform-support/support-model";
import { useProfile } from "@/context/app-provider";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";

/**
 * The dropdown reads an empty value as "nothing chosen" and shows its placeholder. "Any assignee"
 * and "Unassigned" are real choices, so they carry this value in the dropdown and "" outside it.
 */
const EMPTY_CHOICE = "__none__";

export function InboxAssigneeSelect({
    enabled,
    value,
    onChange,
    id,
    mode,
}: {
    enabled: boolean;
    value: string;
    onChange: (value: string) => void;
    id: string;
    mode: "filter" | "assign";
}) {
    const { t } = useTranslation();
    const { profile } = useProfile();
    const identity = profile?.id ?? "";
    const query = useApiQuery<ApiResponse<unknown>>({
        queryKey: platformQueryKey({ identity, resource: "assignees" }),
        url: "platform-support-admin/assignees",
        pagination: false,
        enabled: enabled && Boolean(identity),
        refetchInterval: false,
        refetchOnWindowFocus: true,
        retry: supportQueryRetry,
    });
    if (!enabled) return null;
    const agents = parseAssignees(query.data?.data);
    // "Any" and "unassigned" in the filter; in the assign box an empty value unassigns.
    const options = [
        ...(mode === "filter"
            ? [
                  { label: "platform_support.inbox.filters.any_assignee", value: EMPTY_CHOICE },
                  { label: "platform_support.inbox.unassigned_agent", value: "unassigned" },
              ]
            : [{ label: "platform_support.inbox.unassigned_agent", value: EMPTY_CHOICE }]),
        ...agents.map((agent) => ({ label: agent.name, value: agent.uuid })),
    ];
    return (
        <div className="min-w-44">
            <label className="sr-only" htmlFor={id}>{t("platform_support.inbox.filters.assignee")}</label>
            <SelectBox
                id={id}
                value={value === "" ? EMPTY_CHOICE : value}
                onChange={(next) => onChange(next === null || Array.isArray(next) || next === EMPTY_CHOICE ? "" : String(next))}
                options={options}
                isClearable={false}
                placeholder="platform_support.inbox.filters.assignee"
            />
        </div>
    );
}
