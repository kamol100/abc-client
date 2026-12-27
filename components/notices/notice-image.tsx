"use client";

import { resolveApiAssetUrl } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";

interface NoticeImageProps {
  /** The picture's path as the API gives it (`image` of a notice), or a full address. */
  src: string | null | undefined;
  alt: string;
  className?: string;
}

/**
 * The optional picture of a notice. The frame has a fixed shape, so the text under it does not
 * move when the picture arrives; a picture that cannot be loaded leaves no frame behind.
 */
export function NoticeImage({ src, alt, className }: NoticeImageProps) {
  const url = resolveApiAssetUrl(src);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [url]);

  if (!url || failed) return null;

  return (
    <div data-testid="notice-image" className={cn("aspect-video w-full overflow-hidden rounded-md border bg-muted", className)}>
      {/* A plain img: the picture comes from the API host, like a company logo. */}
      <img src={url} alt={alt} className="h-full w-full object-contain" onError={() => setFailed(true)} />
    </div>
  );
}
