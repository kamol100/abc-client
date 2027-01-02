import { format } from "date-fns";

/** "01-Dec-26": the date style the lists already show. */
export function formatPrintDate(date: Date): string {
  return format(date, "dd-MMM-yy");
}

/** "02-Jan-27 10:30 AM". */
export function formatPrintDateTime(date: Date): string {
  return format(date, "dd-MMM-yy hh:mm a");
}
