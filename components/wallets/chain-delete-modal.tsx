"use client";

import { useId, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import MyButton from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CHAIN_DELETE_CONFIRM_WORD,
  chainDeleteDueAgainInvoice,
  chainDeleteEntries,
  isChainDeleteConfirmed,
} from "@/components/wallets/chain-delete";
import type { LinkedPaymentChain } from "@/components/wallets/wallet-type";
import useApiMutation from "@/hooks/use-api-mutation";
import { formatMoney } from "@/lib/helper/helper";

/** Every list the delete changes: the wallet, the fund, the payment and the invoice. */
const CHAIN_QUERY_KEYS =
  "wallet-transactions,client-wallets,clients,payments,invoices,funds,fund-transactions";

export interface ChainDeleteModalProps {
  api_url: string;
  linked: LinkedPaymentChain;
  /** Translation key of the line under the title. Defaults to the transaction wording. */
  description?: string;
  /**
   * Controlled: the dialog opens from elsewhere (e.g. a row action) and shows no
   * button of its own. Leave both unset for the usual delete button.
   */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/**
 * Delete confirmation for a payment, or a wallet or fund transaction that belongs to one.
 * It names every record the delete takes with it, and the user types OK to allow it.
 */
export function ChainDeleteModal({
  api_url,
  linked,
  description = "wallet.chain_delete.description",
  open,
  onOpenChange,
}: ChainDeleteModalProps) {
  const { t } = useTranslation();
  const inputId = useId();
  const [typed, setTyped] = useState("");
  const deactivateId = useId();
  // A reseller's client recharge: the client is switched off with the delete unless this is unticked.
  const extensionDays = linked.client_extension_days ?? null;
  const [deactivateClient, setDeactivateClient] = useState(true);
  const confirmed = isChainDeleteConfirmed(typed);
  const entries = chainDeleteEntries(linked);
  const dueAgainInvoice = chainDeleteDueAgainInvoice(linked);
  const amount = formatMoney(linked.amount);

  const { mutateAsync: deleteItem, isPending } = useApiMutation<unknown, undefined>({
    url: extensionDays === null ? api_url : `${api_url}?deactivate_client=${deactivateClient ? 1 : 0}`,
    method: "DELETE",
    invalidateKeys: CHAIN_QUERY_KEYS,
    successMessage: "common.item_deleted_successfully",
    defaultErrorMessage: "common.delete_failed",
  });

  const handleDelete = async (close: () => void) => {
    if (!confirmed) return;
    await deleteItem(undefined);
    close();
  };

  return (
    <MyDialog
      trigger={open === undefined ? <MyButton action="delete" icon={true} /> : undefined}
      open={open}
      size="md"
      loading={isPending}
      onOpenChange={(next) => {
        if (!next) {
          setTyped("");
          setDeactivateClient(true);
        }
        onOpenChange?.(next);
      }}
      footer={({ close, loading }) => (
        <>
          <MyButton
            action="cancel"
            variant="outline"
            size="default"
            onClick={close}
            disabled={loading}
            title={t("common.cancel")}
          />
          <MyButton
            action="delete"
            variant="default"
            size="default"
            onClick={() => handleDelete(close)}
            disabled={loading || !confirmed}
            loading={loading}
            title={t("common.delete")}
          />
        </>
      )}
    >
      <div className="flex flex-col gap-4 py-2">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10">
            <TriangleAlert className="h-7 w-7 text-destructive" />
          </div>
          <div className="space-y-2">
            <DialogTitle className="text-center">{t("common.confirm_delete")}</DialogTitle>
            <DialogDescription className="text-center">
              {t(description)}
            </DialogDescription>
          </div>
        </div>

        <ul className="divide-y rounded-md border text-left">
          {entries.map((entry) => (
            <li key={entry.key} className="flex items-start gap-3 px-3 py-2">
              {/* Always ticked: the records go together, none can be left out. */}
              <Checkbox
                checked
                aria-readonly
                tabIndex={-1}
                aria-label={t(entry.label, entry.values)}
                className="pointer-events-none mt-0.5"
              />
              <div className="min-w-0 text-sm">
                <p className="font-medium break-words">{t(entry.label, entry.values)}</p>
                {entry.effect && (
                  <p className="text-muted-foreground break-words">
                    {t(entry.effect, { ...entry.values, amount })}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>

        {dueAgainInvoice && (
          <p className="text-sm text-muted-foreground">
            {t("wallet.chain_delete.invoice_due_again", { id: dueAgainInvoice })}
          </p>
        )}

        {extensionDays !== null && (
          <div className="flex items-start gap-3 rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-left">
            <Checkbox
              id={deactivateId}
              checked={deactivateClient}
              onCheckedChange={(checked) => setDeactivateClient(checked === true)}
              disabled={isPending}
              className="mt-0.5"
            />
            <div className="min-w-0 text-sm">
              <Label htmlFor={deactivateId} className="font-medium">
                {t("wallet.chain_delete.client_inactive.label")}
              </Label>
              <p className="text-muted-foreground break-words">
                {t(
                  deactivateClient
                    ? "wallet.chain_delete.client_inactive.checked"
                    : "wallet.chain_delete.client_inactive.unchecked",
                  { days: extensionDays },
                )}
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-1.5 text-left">
          <Label htmlFor={inputId}>
            {t("wallet.chain_delete.confirm_label", { word: CHAIN_DELETE_CONFIRM_WORD })}
          </Label>
          <Input
            id={inputId}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            placeholder={CHAIN_DELETE_CONFIRM_WORD}
            autoComplete="off"
            disabled={isPending}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.preventDefault();
            }}
          />
        </div>
      </div>
    </MyDialog>
  );
}
