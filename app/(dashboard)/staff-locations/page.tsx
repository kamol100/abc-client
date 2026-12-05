import type { Metadata } from "next";
import StaffLocations from "@/components/staff-locations/staff-locations";
import { t } from "@/lib/i18n/server";

export const metadata: Metadata = {
  title: t("menu.staffs.locations.title"),
  description: t("menu.staffs.locations.title"),
};

export default async function StaffLocationsPage() {
  return <StaffLocations />;
}
