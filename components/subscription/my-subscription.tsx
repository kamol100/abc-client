"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ColumnDef } from "@tanstack/react-table";
import { Check, CreditCard, ReceiptText } from "lucide-react";
import { useFetch } from "@/app/actions";
import Card from "@/components/card";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { RowActions } from "@/components/data-table/row-actions/row-actions";
import DisplayCount from "@/components/display-count";
import { InvoiceListApiResponse, InvoiceRow } from "@/components/invoices/invoice-type";
import MyBadge from "@/components/my-badge";
import MyButton from "@/components/my-button";
import MyTooltip from "@/components/my-tooltip";
import PillTabs from "@/components/pill-tabs";
import CurrentPlanCard from "@/components/subscription/current-plan-card";
import type { BillingPeriod, MySubscriptionPayload } from "@/components/subscription/my-subscription-type";
import PlanOptions from "@/components/subscription/plan-options";
import SubscriptionAddons from "@/components/subscription/subscription-addons";
import SubscriptionPayDialog from "@/components/subscription/subscription-pay-dialog";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import { apiErrorKey, parseApiError, toNumber } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";
import { toast } from "react-toastify";
import LoadFailed from "@/components/subscription/load-failed";

/** Add-ons can be bought while the subscription runs, the grace days included. */
const GOOD_STANDING = ["active", "trialing", "grace"];
/** A plan change or a plan trial needs the bill paid: the API refuses them in grace too. */
const PLAN_CHANGE_STANDING = ["active", "trialing"];

const STATUS_BADGE_TYPE: Record<string, "success" | "decline" | "warning"> = {
  paid: "success",
  due: "decline",
  partial: "warning",
  partial_paid: "warning",
};

const canPayInvoice = (status: string | null | undefined) =>
  status === "due" || status === "partial" || status === "partial_paid";

const subscriptionInvoiceId = (invoice: { id?: unknown; uuid?: string | null }) => {
  if (typeof invoice.id === "string" && invoice.id !== "") return invoice.id;
  if (typeof invoice.uuid === "string" && invoice.uuid !== "") return invoice.uuid;
  return "";
};

function useSubscriptionInvoiceColumns(onPay: (invoiceId: string) => void): ColumnDef<InvoiceRow>[] {
  const { t } = useTranslation();

  return useMemo(
    () => [
      {
        accessorKey: "trackID",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="subscription.invoices.id" />
        ),
        cell: ({ row }) => (
          <span className="text-sm font-medium">{row.original.trackID ?? "—"}</span>
        ),
        enableSorting: false,
        enableHiding: false,
      },
      {
        accessorKey: "create_date",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="subscription.invoices.date" />
        ),
        cell: ({ row }) => (
          <span className="text-sm">{row.original.create_date ?? "—"}</span>
        ),
        enableSorting: false,
      },
      {
        accessorKey: "invoice_type.name",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="subscription.invoices.type" />
        ),
        cell: ({ row }) => (
          <span className="text-sm">{row.original.invoice_type?.name ?? "—"}</span>
        ),
        enableSorting: false,
      },
      {
        accessorKey: "note",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="subscription.page.invoice_for" />
        ),
        cell: ({ row }) => (
          <MyTooltip
            content={row.original.note ?? "—"}
            placement="top"
            className="max-w-sm break-words"
          >
            <span className="max-w-[180px] cursor-default text-sm line-clamp-1">
              {row.original.note ?? "—"}
            </span>
          </MyTooltip>
        ),
        enableSorting: false,
      },
      {
        accessorKey: "after_discount_amount",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="subscription.invoices.amount" />
        ),
        cell: ({ row }) => {
          const total = toNumber(row.original.after_discount_amount ?? row.original.total_amount ?? 0);
          const before = toNumber(row.original.total_amount ?? total);

          return (
            <div>
              <p className="font-semibold text-primary">
                <DisplayCount amount={total} formatCurrency />
              </p>
              {before > total ? (
                <p className="text-xs text-muted-foreground">
                  {t("subscription.page.invoice_discount", {
                    full: before.toLocaleString(),
                    discount: (before - total).toLocaleString(),
                  })}
                </p>
              ) : null}
            </div>
          );
        },
        enableSorting: false,
      },
      {
        accessorKey: "status",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="subscription.invoices.status" />
        ),
        cell: ({ row }) => {
          const status = row.original.status ?? "due";
          const normalizedStatus = status === "partial_paid" ? "partial" : status;
          const type = STATUS_BADGE_TYPE[status] ?? "decline";

          return (
            <MyBadge type={type} variant="soft">
              <span className="capitalize">
                {t(`invoice.filter.status_${normalizedStatus}`, {
                  defaultValue: normalizedStatus.replace("_", " "),
                })}
              </span>
            </MyBadge>
          );
        },
        enableSorting: false,
      },
      {
        id: "actions",
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            className="mr-2 flex justify-end"
            title="common.actions"
          />
        ),
        // ⚙ → Row actions on this list. Pay opens the table's pay dialog.
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                key: "pay",
                label: "subscription.invoices.pay",
                icon: CreditCard,
                visible: canPayInvoice(row.original.status),
                onSelect: () => onPay(subscriptionInvoiceId(row.original)),
              },
            ]}
            defaultStyle="icons"
            className="mr-2"
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [onPay, t],
  );
}

function SubscriptionInvoiceTable() {
  const { t } = useTranslation();
  const [payInvoiceId, setPayInvoiceId] = useState<string | null>(null);
  const onPay = useCallback((invoiceId: string) => {
    if (invoiceId !== "") setPayInvoiceId(invoiceId);
  }, []);
  const columns = useSubscriptionInvoiceColumns(onPay);
  const { data, isLoading, isFetching, setCurrentPage, error: listError } = useApiQuery<InvoiceListApiResponse>({
    queryKey: ["my-subscription-invoices"],
    url: "my-subscription/invoices",
  });

  const invoices = data?.data?.data ?? [];
  const pagination = data?.data?.pagination;
  const toolbarTitle = pagination?.total
    ? `${t("subscription.invoices.title")} (${pagination.total})`
    : t("subscription.invoices.title");

  const toolbar: DataTableToolbarConfig = {
    title: toolbarTitle,
    page: "subscription_invoices",
    // Everything this account was billed, wallet recharges included.
    end: [{ key: "my-bills", node: <MyButton url="/my-bills" icon={false} title="my_bill.all_bills" />, inFilterRow: false }],
  };

  return (
    <>
      <DataTable
        error={listError}
        data={invoices}
        columns={columns}
        pagination={pagination}
        setCurrentPage={setCurrentPage}
        isLoading={isLoading}
        isFetching={isFetching}
        queryKey="my-subscription-invoices"
        toolbar={toolbar}
      />
      <SubscriptionPayDialog
        open={payInvoiceId !== null}
        invoiceId={payInvoiceId}
        onOpenChange={(open) => {
          if (!open) setPayInvoiceId(null);
        }}
      />
    </>
  );
}

function PaymentNotice({
  type,
  message,
}: {
  type: "success" | "error" | "info";
  message: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-md border px-4 py-3 text-sm",
        type === "success" &&
          "border-success/30 bg-success/10 theme-tone-success",
        type === "error" && "border-destructive/30 bg-destructive/10 text-destructive",
        type === "info" && "border-primary/30 bg-primary/10 text-primary",
      )}
    >
      {type === "success" ? <Check className="h-4 w-4 shrink-0" aria-hidden /> : null}
      {message}
    </div>
  );
}

function useSubscriptionPaymentNotice() {
  const { t } = useTranslation();
  const params = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const executeRef = useRef(false);

  const executeMutation = useMutation({
    mutationFn: async (paymentID: string) => {
      const response = await useFetch({
        url: "/my-subscription/invoices/pay/bkash/execute",
        method: "POST",
        data: { paymentID },
      });
      if (!response?.success) {
        throw response;
      }
      return response?.data;
    },
    onSuccess: () => {
      ["my-subscription-invoices", "my-subscription", "my-subscription-plans", "my-subscription-payable", "my-wallet", "settings"].forEach((key) => {
        queryClient.invalidateQueries({ queryKey: [key] });
      });
      toast.success(t("subscription.payment.success"));
      router.replace("/subscription?payment=success");
    },
    onError: (error) => {
      const keyed = apiErrorKey(error);
      const pending = keyed?.key === "subscription.payment.errors.pending";
      // bKash has the money but the bills are not marked paid yet: not a failure.
      const review = keyed?.key === "subscription.payment.errors.review";
      toast.error(
        keyed
          ? t(keyed.key, { ...keyed.params, defaultValue: keyed.message ?? t("subscription.payment.errors.failed") })
          : t(String(parseApiError(error) || "subscription.payment.errors.failed")),
      );
      router.replace(
        review
          ? "/subscription?payment=review"
          : pending
            ? "/subscription?payment=pending"
            : "/subscription?payment=failure",
      );
    },
  });

  useEffect(() => {
    const status = params.get("status");
    const paymentID = params.get("paymentID");

    if (status === "cancel") {
      router.replace("/subscription?payment=cancel");
      return;
    }
    if (status === "failure") {
      router.replace("/subscription?payment=failure");
      return;
    }
    if (status === "success" && paymentID && !executeRef.current) {
      executeRef.current = true;
      executeMutation.mutate(paymentID);
    }
  }, [executeMutation, params, router]);

  const status = params.get("status");
  const payment = params.get("payment");
  const paymentID = params.get("paymentID");

  if (executeMutation.isPending || (status === "success" && paymentID)) {
    return <PaymentNotice type="info" message={t("subscription.payment.processing")} />;
  }
  if (payment === "cancel") {
    return <PaymentNotice type="error" message={t("subscription.payment.cancelled")} />;
  }
  if (payment === "failure") {
    return <PaymentNotice type="error" message={t("subscription.payment.failure_notice")} />;
  }
  if (payment === "pending") {
    return <PaymentNotice type="info" message={t("subscription.payment.pending_notice")} />;
  }
  if (payment === "review") {
    return <PaymentNotice type="info" message={t("subscription.payment.errors.review")} />;
  }
  if (payment === "success") {
    return <PaymentNotice type="success" message={t("subscription.payment.success_notice")} />;
  }

  return null;
}

type SubscriptionTab = "plan" | "invoices";

const TAB_PARAM = "tab";

export default function MySubscription() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useSearchParams();
  const paymentNotice = useSubscriptionPaymentNotice();
  const { data, isLoading, isError, refetch } = useApiQuery<ApiResponse<MySubscriptionPayload>>({
    queryKey: ["my-subscription"],
    url: "my-subscription",
    pagination: false,
  });

  // The open tab is in the address, so a reload or a shared link opens the same one.
  const tab: SubscriptionTab = params.get(TAB_PARAM) === "invoices" ? "invoices" : "plan";
  // The invoice list is asked for only once its tab has been opened; after that it stays loaded.
  const [invoicesOpened, setInvoicesOpened] = useState(tab === "invoices");
  const selectTab = (next: SubscriptionTab) => {
    if (next === "invoices") setInvoicesOpened(true);
    router.replace(next === "invoices" ? `/subscription?${TAB_PARAM}=invoices` : "/subscription", { scroll: false });
  };

  const payload = data?.data;
  const summary = payload?.summary;
  const [payInvoiceId, setPayInvoiceId] = useState<string | null>(null);

  return (
    <div className="space-y-5">
      {paymentNotice}
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-72">
          <h1 className="text-2xl font-bold tracking-tight">{t("subscription.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("subscription.page.subtitle")}</p>
        </div>
        <PillTabs
          label={t("subscription.tabs.label")}
          value={tab}
          onChange={selectTab}
          items={[
            { value: "plan", label: t("subscription.page.tab_plan"), icon: CreditCard },
            { value: "invoices", label: t("subscription.tabs.invoices"), icon: ReceiptText },
          ]}
        />
      </div>
      <div role="tabpanel" hidden={tab !== "plan"} className="space-y-6">
        {isLoading ? (
          // The plan card's height while it loads, so the page does not jump.
          <div className="grid gap-4 lg:grid-cols-3" aria-hidden>
            <div className="h-80 animate-pulse rounded-lg border bg-muted/40 lg:col-span-2" />
            <div className="h-52 animate-pulse rounded-lg border bg-muted/40 lg:h-80" />
          </div>
        ) : isError ? (
          <LoadFailed message="subscription.load_failed" onRetry={() => refetch()} />
        ) : !summary || !payload ? (
          <p className="text-sm text-muted-foreground">{t("subscription.empty")}</p>
        ) : (
          <>
            <CurrentPlanCard payload={payload} onPay={setPayInvoiceId} />
            <PlanOptions
              clients={payload.usage?.clients ?? 0}
              currentPeriod={(summary.billing_period ?? "month") as BillingPeriod}
              paidUntil={summary.ends_at}
              canManage={payload.can_manage === true}
              inGoodStanding={PLAN_CHANGE_STANDING.includes(summary.state)}
              onInvoice={setPayInvoiceId}
            />
            <SubscriptionAddons
              addons={payload.addons ?? []}
              available={payload.available_addons ?? []}
              canManage={payload.can_manage === true}
              inGoodStanding={GOOD_STANDING.includes(summary.state)}
            />
          </>
        )}
        {/* An upgrade's invoice, paid here as soon as it is made. */}
        <SubscriptionPayDialog
          open={payInvoiceId !== null}
          invoiceId={payInvoiceId}
          onOpenChange={(open) => {
            if (!open) setPayInvoiceId(null);
          }}
        />
      </div>
      <div role="tabpanel" hidden={tab !== "invoices"}>
        {(invoicesOpened || tab === "invoices") && <SubscriptionInvoiceTable />}
      </div>
    </div>
  );
}
