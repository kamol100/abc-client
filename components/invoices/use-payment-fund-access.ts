import { paymentFundAccess, type PaymentFundAccess } from "@/components/invoices/payment-fund-access";
import { usePermissions, useProfile } from "@/context/app-provider";

/** paymentFundAccess for the signed-in user: every form that collects money from a client uses it. */
export function usePaymentFundAccess(): PaymentFundAccess {
    const { hasPermission } = usePermissions();
    const { profile } = useProfile();

    return paymentFundAccess({
        staff: profile.staff,
        canChangeFund: hasPermission("invoices.change-fund"),
        canUseBkashFund: hasPermission("invoices.bkash-fund-access"),
        isResellerOwner: profile.reseller_owner === true,
    });
}
