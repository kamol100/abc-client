"use client";

import { ReactNode, useRef, useState } from "react";
import MyTooltip from "@/components/my-tooltip";
import { cn } from "@/lib/utils";

type Props = {
    /** Shown as is (never translated), and the tooltip's text. */
    text: string;
    /** Styled content shown in place of `text` (the tooltip still shows `text`). */
    children?: ReactNode;
    className?: string;
};

/**
 * One line of text that never wraps: cut with an ellipsis when its box is too narrow, and then the whole
 * text shows in a tooltip on hover. Text that fits shows no tooltip. Its parent must let it shrink
 * (`min-w-0` on a flex item). Styled parts (`children`) are cut as one line, the ellipsis at the end.
 */
export default function TruncatedText({ text, children, className }: Props) {
    const ref = useRef<HTMLSpanElement>(null);
    const [open, setOpen] = useState(false);

    const isCut = () => {
        const element = ref.current;
        return !!element && element.scrollWidth > element.clientWidth;
    };

    return (
        <MyTooltip
            content={<span className="break-words">{text}</span>}
            open={open}
            onOpenChange={(next) => setOpen(next && isCut())}
            triggerClassName="min-w-0 max-w-full"
        >
            <span ref={ref} className={cn("min-w-0 truncate", className)} data-truncated-text>
                {children ?? text}
            </span>
        </MyTooltip>
    );
}
