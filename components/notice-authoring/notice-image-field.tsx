"use client";

import { FieldShell } from "@/components/form-builder/fields/field-shell";
import MyButton from "@/components/my-button";
import { NoticeImage } from "@/components/notices/notice-image";
import { noticeImageFileError } from "@/components/notice-authoring/notice-authoring-type";
import useApiMutation from "@/hooks/use-api-mutation";
import { cn } from "@/lib/utils";
import { Loader2, Upload } from "lucide-react";
import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";

interface NoticeImageFieldProps {
  /** Form path of the value: the picture's path from the upload, or "" without one. */
  name: string;
  /** API path of the author's notices; the upload goes to `/{api}/image`. */
  api: string;
}

/**
 * The optional picture of a notice. Choosing a file uploads it at once and keeps its path in the
 * form; the notice is given the picture when the form is saved. Removing it only clears the form
 * value: the API removes a picture no notice uses.
 */
export function NoticeImageField({ name, api }: NoticeImageFieldProps) {
  const { t } = useTranslation();
  const { setValue } = useFormContext();
  const watched = useWatch({ name });
  const image = typeof watched === "string" ? watched : "";
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const upload = useApiMutation<{ image: string }, FormData>({
    url: `/${api}/image`,
    method: "POST",
    defaultErrorMessage: "notice_authoring.image.upload_failed",
    onSuccess: (data) => {
      if (typeof data?.image === "string" && data.image !== "") {
        setValue(name, data.image, { shouldDirty: true, shouldValidate: true });
      }
    },
  });
  const busy = upload.isPending;

  const uploadFile = (file: File | null) => {
    if (inputRef.current) inputRef.current.value = "";
    if (!file || busy) return;
    const error = noticeImageFileError(file);
    if (error) {
      toast.error(t(`notice_authoring.image.${error}`));
      return;
    }
    const body = new FormData();
    body.append("image", file);
    upload.mutate(body);
  };

  const onDragOver = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    if (!busy) setDragging(true);
  };
  const onDrop = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setDragging(false);
    uploadFile(event.dataTransfer.files.item(0));
  };

  return (
    <FieldShell name={name} label={{ labelText: "notice_authoring.fields.image", tooltip: "notice_authoring.fields.image_hint" }}>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        data-testid="notice-image-input"
        onChange={(event: ChangeEvent<HTMLInputElement>) => uploadFile(event.target.files?.item(0) ?? null)}
      />
      {/* One frame for both states, so choosing or removing a picture moves nothing below. */}
      <div className="relative w-full max-w-sm">
        {image ? (
          <>
            <NoticeImage src={image} alt={t("notice_authoring.fields.image")} />
            {/* The corner slot is positioned here: a button with a tooltip sits in a wrapper that would otherwise take a line. */}
            <div className="absolute right-1.5 top-1.5 z-10">
              <MyButton
                type="button"
                action="cancel"
                size="icon"
                variant="outline"
                tooltip="notice_authoring.image.remove"
                aria-label={t("notice_authoring.image.remove")}
                className="size-7 bg-background"
                onClick={() => setValue(name, "", { shouldDirty: true, shouldValidate: true })}
              />
            </div>
          </>
        ) : (
          <button
            type="button"
            disabled={busy}
            aria-label={t("notice_authoring.image.choose")}
            onClick={() => inputRef.current?.click()}
            onDragEnter={onDragOver}
            onDragOver={onDragOver}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={cn(
              "flex aspect-video w-full flex-col items-center justify-center gap-1.5 rounded-md border border-dashed bg-muted/40 px-3 text-center text-sm text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              dragging && "border-primary bg-muted",
              busy && "cursor-not-allowed opacity-70",
            )}
          >
            {busy ? <Loader2 className="size-5 animate-spin" /> : <Upload className="size-5" />}
            <span className="font-medium">{t(busy ? "notice_authoring.image.uploading" : "notice_authoring.image.choose")}</span>
            <span className="text-xs">{t("notice_authoring.image.limits")}</span>
          </button>
        )}
      </div>
    </FieldShell>
  );
}
