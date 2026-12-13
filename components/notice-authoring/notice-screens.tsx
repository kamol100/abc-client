"use client";

import { useProfile } from "@/context/app-provider";
import { NoticeForm } from "@/components/notice-authoring/notice-form";
import { NoticeReceipts } from "@/components/notice-authoring/notice-receipts";
import { NoticeTable } from "@/components/notice-authoring/notice-table";
import { noticeAuthorConfig, type NoticeAuthorConfig } from "@/components/notice-authoring/notice-authoring-type";

/** "platform" for /platform-notices; "own" for /my-notices, which writes as the signed-in company or reseller. */
export type NoticeScreenScope = "platform" | "own";

function useNoticeAuthor(scope: NoticeScreenScope): NoticeAuthorConfig {
  const { profile } = useProfile();
  if (scope === "platform") return noticeAuthorConfig("platform");
  return noticeAuthorConfig(profile?.reseller ? "reseller" : "company");
}

export function NoticeListScreen({ scope }: { scope: NoticeScreenScope }) {
  return <NoticeTable author={useNoticeAuthor(scope)} />;
}

export function NoticeComposeScreen({ scope, id }: { scope: NoticeScreenScope; id?: string }) {
  const author = useNoticeAuthor(scope);
  return <NoticeForm author={author} mode={id ? "edit" : "create"} id={id} />;
}

export function NoticeReceiptsScreen({ scope, id }: { scope: NoticeScreenScope; id: string }) {
  return <NoticeReceipts author={useNoticeAuthor(scope)} id={id} />;
}
