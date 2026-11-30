"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import MyButton from "@/components/my-button";
import type { TicketScope } from "@/lib/tickets/ticket-attachment-src";

/** Same limits as the API (TicketAttachments). */
export const MAX_REPLY_IMAGES = 3;
export const MAX_REPLY_IMAGE_BYTES = 5 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
/** A phone photo is shrunk to this longest side before it is sent. */
const MAX_EDGE = 1600;
const JPEG_QUALITY = 0.85;

export type ReplyImage = { id: string; file: File; url: string };

/** A smaller JPEG of a large photo; the file itself when it is small or cannot be read here. */
async function shrink(file: File): Promise<File> {
    if (typeof createImageBitmap !== "function" || typeof document === "undefined") return file;
    try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
        if (scale === 1 && file.size <= 1024 * 1024) {
            bitmap.close();
            return file;
        }
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
        if (!blob || blob.size >= file.size) return file;
        return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
    } catch {
        return file;
    }
}

/** The images picked for one reply, with their previews. */
export function useReplyImages() {
    const { t } = useTranslation();
    const [images, setImages] = useState<ReplyImage[]>([]);
    const imagesRef = useRef(images);
    imagesRef.current = images;

    useEffect(() => () => imagesRef.current.forEach((image) => URL.revokeObjectURL(image.url)), []);

    const add = useCallback(
        async (files: FileList | File[]) => {
            const room = MAX_REPLY_IMAGES - imagesRef.current.length;
            const picked = Array.from(files);
            if (picked.length > room) toast.error(t("ticket.reply.images.too_many", { max: MAX_REPLY_IMAGES }));

            const next: ReplyImage[] = [];
            for (const file of picked.slice(0, Math.max(0, room))) {
                if (!ACCEPTED.includes(file.type)) {
                    toast.error(t("ticket.reply.images.wrong_type"));
                    continue;
                }
                const ready = await shrink(file);
                if (ready.size > MAX_REPLY_IMAGE_BYTES) {
                    toast.error(t("ticket.reply.images.too_large"));
                    continue;
                }
                next.push({ id: `${Date.now()}-${Math.random()}`, file: ready, url: URL.createObjectURL(ready) });
            }
            if (next.length > 0) setImages((current) => [...current, ...next].slice(0, MAX_REPLY_IMAGES));
        },
        [t],
    );

    const remove = useCallback((id: string) => {
        setImages((current) => {
            const gone = current.find((image) => image.id === id);
            if (gone) URL.revokeObjectURL(gone.url);
            return current.filter((image) => image.id !== id);
        });
    }, []);

    const clear = useCallback(() => {
        setImages((current) => {
            current.forEach((image) => URL.revokeObjectURL(image.url));
            return [];
        });
    }, []);

    return { images, add, remove, clear };
}

type PickerProps = {
    images: ReplyImage[];
    onAdd: (files: FileList) => void;
    onRemove: (id: string) => void;
    disabled?: boolean;
};

/** The image button of a reply box. */
export function ReplyImageButton({ images, onAdd, disabled }: Omit<PickerProps, "onRemove">) {
    const { t } = useTranslation();
    const input = useRef<HTMLInputElement>(null);
    const full = images.length >= MAX_REPLY_IMAGES;

    return (
        <>
            <input
                ref={input}
                type="file"
                accept={ACCEPTED.join(",")}
                multiple
                hidden
                onChange={(event) => {
                    if (event.target.files?.length) onAdd(event.target.files);
                    event.target.value = "";
                }}
            />
            <MyButton
                type="button"
                variant="outline"
                size="icon"
                className="shrink-0"
                disabled={disabled || full}
                aria-label={t("ticket.reply.images.add")}
                tooltip={full ? t("ticket.reply.images.too_many", { max: MAX_REPLY_IMAGES }) : "ticket.reply.images.add"}
                onClick={() => input.current?.click()}
            >
                <ImagePlus className="h-4 w-4" />
            </MyButton>
        </>
    );
}

/** Previews of the picked images, each with a remove button. */
export function ReplyImagePreviews({ images, onRemove, disabled }: Omit<PickerProps, "onAdd">) {
    const { t } = useTranslation();
    if (images.length === 0) return null;

    return (
        <ul className="flex flex-wrap gap-2" aria-label={t("ticket.reply.images.picked")}>
            {images.map((image) => (
                <li key={image.id} className="relative h-20 w-20 overflow-hidden rounded-md border">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a local preview (blob: URL) */}
                    <img src={image.url} alt={image.file.name} className="h-full w-full object-cover" />
                    <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onRemove(image.id)}
                        aria-label={t("ticket.reply.images.remove", { name: image.file.name })}
                        className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-background/90 text-foreground shadow"
                    >
                        <X className="h-3.5 w-3.5" aria-hidden />
                    </button>
                </li>
            ))}
        </ul>
    );
}

/**
 * Sends a reply with images through the Next proxy (a Server Action cannot carry
 * several photos). Throws the API's message when the reply is refused.
 */
export async function sendReplyWithImages(
    scope: TicketScope,
    ticketId: string,
    message: string,
    images: ReplyImage[],
    extra: Record<string, string> = {},
): Promise<void> {
    const form = new FormData();
    if (message.trim() !== "") form.append("message", message);
    images.forEach((image) => form.append("images[]", image.file, image.file.name));
    Object.entries(extra).forEach(([key, value]) => form.append(key, value));

    const response = await fetch(`/api/ticket-replies/${scope}/${encodeURIComponent(ticketId)}`, {
        method: "POST",
        headers: { "X-Requested-With": "XMLHttpRequest" },
        body: form,
    });
    const payload = (await response.json().catch(() => null)) as
        | { success?: boolean; message?: string; error?: { message?: string } }
        | null;
    if (!response.ok || payload?.success === false) {
        throw new Error(payload?.error?.message ?? payload?.message ?? "Unable to process request");
    }
}
