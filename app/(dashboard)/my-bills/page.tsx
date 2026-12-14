import { Metadata } from "next";
import MyBillTable from "@/components/my-bills/my-bill-table";
import { t } from "@/lib/i18n/server";

export const metadata: Metadata = {
    title: t("my_bill.title"),
};

export default function MyBillsPage() {
    return <MyBillTable />;
}
