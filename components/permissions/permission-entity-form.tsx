"use client";

import { FC, useEffect, useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { z } from "zod";
import { useFetch } from "@/app/actions";
import type { SelectBoxValue } from "@/components/controls/select-box";
import { SelectInput } from "@/components/controls/select-input";
import MyButton from "@/components/my-button";
import Card from "@/components/card";
import { Badge } from "@/components/ui/badge";
import PermissionGroupsPanel, { PermissionGroupsPanelSkeleton } from "@/components/permissions/permission-groups-panel";
import { buildPermissionGroups, type PermissionShowFilter } from "@/components/permissions/permission-groups";
import { usePermissionGroupIcon } from "@/components/permissions/permission-group-icons";
import { usePinnedPermissionGroups } from "@/components/permissions/use-pinned-permission-groups";
import { CardContent } from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import { parseApiError } from "@/lib/helper/helper";
import {
  PermissionRow,
  PermissionRowSchema,
  PermissionSelectionSchema,
  permissionsForRole,
} from "@/components/permissions/permission-type";

type UserType = "reseller" | "user";

type Props = {
  entityId: string;
  userType: UserType | null;
};

type EntityPermissionData = {
  role_id?: number | string | null;
  permissions?: string[];
  /** The user's or reseller's name, for the badge. */
  name?: string | null;
  /** What the reseller's subscription plan and add-ons allow; null or absent when no plan limits it. */
  plan_permissions?: string[] | null;
  /** Permissions the page does not list for a reseller (its dashboard cards follow its features). */
  hidden_permissions?: string[] | null;
};

type EntityPermissionResponse = ApiResponse<EntityPermissionData>;

type PermissionMutationInput = {
  action: "add" | "remove";
  permissions: string[];
};

const SHOW_FILTERS: PermissionShowFilter[] = ["all", "granted", "not_granted"];

const PermissionEntityForm: FC<Props> = ({ entityId, userType }) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const router = useRouter();
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [show, setShow] = useState<PermissionShowFilter>("all");
  const pinnedGroups = usePinnedPermissionGroups();
  const groupIcon = usePermissionGroupIcon();

  const backUrl = userType === "user" ? "/users" : "/resellers";
  const permissionUrl = userType ? `${userType}-permissions/${entityId}` : "";
  const permissionQueryKey = useMemo(
    () => ["entity-permissions", userType ?? "unknown", entityId],
    [entityId, userType]
  );

  const { data: permissionsResponse, isLoading: isPermissionsLoading, isError: isPermissionsError } =
    useApiQuery<ApiResponse<PermissionRow[]>>({
      queryKey: ["permissions"],
      url: "permissions",
      pagination: false,
    });

  const {
    data: entityPermissionsResponse,
    isLoading: isEntityPermissionsLoading,
    isFetching: isEntityPermissionsFetching,
    isError: isEntityPermissionsError,
  } = useApiQuery<EntityPermissionResponse>({
    queryKey: permissionQueryKey,
    url: permissionUrl,
    pagination: false,
    enabled: !!permissionUrl,
  });

  const allPermissions = useMemo(() => {
    const payload = permissionsResponse?.data ?? [];
    return payload
      .map((item) => PermissionRowSchema.safeParse(item))
      .filter((item) => item.success)
      .map((item) => item.data);
  }, [permissionsResponse]);

  // A reseller cannot be given more than its own subscription plan holds: only those permissions
  // are listed, plus any it already has (so they can still be taken away).
  // The API also names permissions that are never listed for this reseller (its dashboard cards).
  const planPermissions = entityPermissionsResponse?.data?.plan_permissions;
  const hiddenPermissions = entityPermissionsResponse?.data?.hidden_permissions;
  // A company Admin user's role is the company's: a reseller's own permissions are not listed for it.
  const listedPermissions = useMemo(() => {
    const forRole = permissionsForRole(allPermissions, userType === "reseller");
    if (!Array.isArray(hiddenPermissions)) return forRole;
    const hidden = new Set(hiddenPermissions);
    return forRole.filter((permission) => !hidden.has(permission.name));
  }, [allPermissions, hiddenPermissions, userType]);
  const permissions = useMemo(() => {
    if (!Array.isArray(planPermissions)) return listedPermissions;
    const allowed = new Set([...planPermissions, ...(entityPermissionsResponse?.data?.permissions ?? [])]);
    return listedPermissions.filter((permission) => allowed.has(permission.name));
  }, [listedPermissions, planPermissions, entityPermissionsResponse]);
  const hiddenByPlan = listedPermissions.length - permissions.length;

  const roleId = useMemo(() => {
    const parsed = z.coerce.number().safeParse(entityPermissionsResponse?.data?.role_id);
    return parsed.success ? parsed.data : undefined;
  }, [entityPermissionsResponse]);

  useEffect(() => {
    const parsed = PermissionSelectionSchema.safeParse(entityPermissionsResponse?.data?.permissions ?? []);
    setSelectedPermissions(parsed.success ? parsed.data : []);
  }, [entityPermissionsResponse]);

  const permissionGroups = useMemo(() => buildPermissionGroups(permissions), [permissions]);
  // Count only what the page lists: a hidden permission the role still holds is not shown.
  const grantedCount = useMemo(() => {
    const selected = new Set(selectedPermissions);
    return permissions.filter((permission) => selected.has(permission.name)).length;
  }, [permissions, selectedPermissions]);

  const getGroupPermissionNames = (groupPermissions: PermissionRow[]): string[] =>
    groupPermissions.map((permission) => permission.name);

  const getErrorMessage = (error: unknown): string => {
    const parsed = parseApiError(error);
    if (parsed) return parsed;
    return t("permission.messages.failed_update");
  };

  const updatePermissionMutation = useMutation<string[], unknown, PermissionMutationInput>({
    mutationFn: async ({ action, permissions: mutationPermissions }) => {
      if (!roleId) {
        throw new Error(t("permission.messages.select_role_first"));
      }

      const response = await useFetch({
        url: `/permission-${action}`,
        method: "POST",
        data: {
          role_id: roleId,
          permission: mutationPermissions,
        },
      });

      if (!response?.success) {
        throw response;
      }

      const parsed = PermissionSelectionSchema.safeParse(response.data);
      return parsed.success ? parsed.data : [];
    },
    onSuccess: (updatedPermissions) => {
      setSelectedPermissions(updatedPermissions);
      toast.success(t("permission.messages.updated"));

      if (userType) {
        queryClient.setQueryData<EntityPermissionResponse>(permissionQueryKey, (previous) => {
          if (!previous) {
            return {
              success: true,
              data: {
                role_id: roleId ?? null,
                permissions: updatedPermissions,
              },
            };
          }
          return {
            ...previous,
            data: {
              ...previous.data,
              permissions: updatedPermissions,
            },
          };
        });
      }
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
    },
  });

  const entityName = entityPermissionsResponse?.data?.name?.trim() || null;
  const isDetailLoading = isEntityPermissionsLoading || isEntityPermissionsFetching;
  const isDisabled = updatePermissionMutation.isPending || !roleId || isDetailLoading;

  const handleGroupToggle = (groupPermissions: PermissionRow[], checked: boolean) => {
    updatePermissionMutation.mutate({
      action: checked ? "add" : "remove",
      permissions: getGroupPermissionNames(groupPermissions),
    });
  };

  const handlePermissionToggle = (permissionName: string, checked: boolean) => {
    updatePermissionMutation.mutate({
      action: checked ? "add" : "remove",
      permissions: [permissionName],
    });
  };

  /** Opens the permissions of the reseller picked in the header dropdown. */
  const handleResellerChange = (value: SelectBoxValue) => {
    if (typeof value !== "string" || value === "" || value === entityId) return;
    router.push(`/permissions/${encodeURIComponent(value)}?type=reseller`);
  };

  if (!userType) {
    return (
      <Card>
        <CardContent className="py-6 text-sm text-destructive">{t("common.request_failed")}</CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-1 min-h-0 flex-col gap-4">
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
          <div className="flex min-w-0 items-center gap-3 lg:mr-auto">
            <MyButton
              variant="outline"
              size="icon"
              url={backUrl}
              className="shrink-0"
              aria-label={t("permission.back")}
              tooltip={t("permission.back")}
            >
              <ArrowLeft className="h-4 w-4" />
            </MyButton>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-semibold">{t("permission.title_plural")}</h1>
                {userType === "reseller" ? (
                  // Fixed width, so the header does not move while the reseller list loads.
                  <div className="w-56 max-w-full">
                    <SelectInput
                      id="permission_reseller"
                      value={entityId}
                      onChange={handleResellerChange}
                      api="/dropdown-resellers/company"
                      optionValueKey="uuid"
                      placeholder="permission.reseller.placeholder"
                      isSearchable
                      isClearable={false}
                    />
                  </div>
                ) : (
                  <Badge variant="secondary" className="min-w-0 max-w-64 gap-1" title={entityName ?? undefined}>
                    <span className="capitalize">{userType}</span>
                    {entityName && (
                      <>
                        <span aria-hidden>:</span>
                        <span className="truncate">{entityName}</span>
                      </>
                    )}
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground">{t("permission.description")}</p>
              {Array.isArray(planPermissions) && hiddenByPlan > 0 && (
                <p className="text-sm text-muted-foreground">
                  {t("permission.reseller.plan_limit", { count: hiddenByPlan })}
                </p>
              )}
            </div>
          </div>

          <ToggleGroup
            type="single"
            value={show}
            onValueChange={(value) => value && setShow(value as PermissionShowFilter)}
            disabled={!roleId}
            aria-label={t("permission.show.label")}
            className="h-9 w-full gap-0 rounded-[var(--radius)] border border-input p-0.5 sm:w-auto"
          >
            {SHOW_FILTERS.map((value) => (
              <ToggleGroupItem
                key={value}
                value={value}
                className="h-full flex-1 rounded-[var(--radius)] px-3 text-xs font-medium data-[state=on]:bg-accent sm:flex-none"
              >
                {t(`permission.show.${value}`)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>

          <div className="flex h-9 items-center gap-2 whitespace-nowrap rounded-[var(--radius)] border px-3 text-xs text-muted-foreground">
            {t("permission.granted")}
            <span className="text-sm font-semibold tabular-nums text-foreground">
              {grantedCount} / {permissions.length}
            </span>
          </div>
        </CardContent>
      </Card>

      {isEntityPermissionsError && (
        <Card>
          <CardContent className="py-6 text-sm text-destructive">
            {t("permission.errors.role_permissions_fetch")}
          </CardContent>
        </Card>
      )}

      {!isDetailLoading && !isEntityPermissionsError && !roleId && (
        <Card>
          <CardContent className="py-6 text-sm text-destructive">
            {t("permission.messages.select_role_first")}
          </CardContent>
        </Card>
      )}

      {isPermissionsLoading && <PermissionGroupsPanelSkeleton />}

      {isPermissionsError && (
        <Card>
          <CardContent className="py-6 text-sm text-destructive">{t("permission.errors.permissions_fetch")}</CardContent>
        </Card>
      )}

      {!isPermissionsLoading && !isPermissionsError && !isEntityPermissionsError && (
        permissionGroups.length === 0 ? (
          <Card>
            <CardContent className="py-6 text-sm text-muted-foreground">{t("permission.empty_permissions")}</CardContent>
          </Card>
        ) : (
          <PermissionGroupsPanel
            groups={permissionGroups}
            selected={selectedPermissions}
            show={roleId ? show : "all"}
            disabled={isDisabled}
            onTogglePermission={handlePermissionToggle}
            onToggleGroup={handleGroupToggle}
            pins={pinnedGroups.pins}
            canPin={pinnedGroups.canPin}
            pinDisabled={pinnedGroups.isSaving}
            onTogglePin={pinnedGroups.toggle}
            groupIcon={groupIcon}
          />
        )
      )}
    </div>
  );
};

export default PermissionEntityForm;
