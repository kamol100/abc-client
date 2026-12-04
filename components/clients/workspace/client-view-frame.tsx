import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export type ClientViewVariant = "page" | "overlay";

type Props = Omit<ComponentProps<"div">, "children"> & {
    /** "overlay": inside the modal / drawer, whose body scrolls the view. */
    variant: ClientViewVariant;
    /** Back, status switch, search and action buttons: every control is 36px high. */
    header: ReactNode;
    children: ReactNode;
};

/**
 * The layout of the client view, shared by the view and by the skeleton shown while its code downloads,
 * so the two can never differ in size.
 *
 * The header stays at the top while the rest scrolls (tablet and up; on a phone it would cover too much).
 * Its controls wrap: when they do not fit, the search and then the buttons take a row of their own.
 *
 * - Page: the view scrolls itself. That would clip the focus rings on its left edge, so it has 4px of
 *   padding there and a matching negative margin.
 * - Overlay: the modal / drawer body scrolls and has no padding of its own; the header and the content
 *   each bring theirs, so the header reaches the edges and nothing shows beside it while scrolling.
 */
export default function ClientViewFrame({ variant, header, children, className, ...rest }: Props) {
    const isPage = variant === "page";

    return (
        <div className={cn(isPage && "-ml-1 overflow-auto pl-1 pr-3", className)} {...rest}>
            <div
                className={cn(
                    "z-20 flex flex-wrap items-start gap-x-3 gap-y-2 border-b bg-background py-2 md:sticky md:top-0",
                    // Page: the same canvas as the page behind it (the theme's gradient, fixed to the screen,
                    // when gradients are on), so the bar it scrolls under shows no band. The modal / drawer
                    // panel is a flat background, and so is the bar there.
                    isPage ? "theme-canvas -ml-1 pl-1" : "px-4 md:px-5",
                )}
            >
                {header}
            </div>
            <div className={cn("space-y-4 pt-4", !isPage && "px-4 pb-4 md:px-5 md:pb-5")}>{children}</div>
        </div>
    );
}
