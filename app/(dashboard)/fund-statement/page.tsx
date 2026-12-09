import { Metadata } from "next";
import { t } from "@/lib/i18n/server";
import FundStatementView from "@/components/fund-statement/fund-statement-view";

export const metadata: Metadata = {
  title: t("fund_statement.title"),
};

export default function FundStatementPage() {
  return <FundStatementView />;
}
