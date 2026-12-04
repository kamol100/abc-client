import type { FC, ReactNode } from "react";
import Card from "@/components/card";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * How many rows each card of the client details shows. The cards render them for every client (an
 * empty value is a dash), and the loading skeleton draws the same number, so nothing moves on load.
 */
export const CLIENT_INFO_ROWS = { basic: 8, billing: 8, server: 8 } as const;

type CardProps = {
    title: ReactNode;
    /** A small button on the right of the title. */
    action?: ReactNode;
    children: ReactNode;
    "data-client-info-card"?: string;
};

/** One card of the client details: a title bar and a list of label / value rows. Only theme tokens. */
export const ClientInfoCard: FC<CardProps> = ({ title, action, children, ...rest }) => (
    <Card className="flex min-w-0 flex-col overflow-hidden rounded-xl" {...rest}>
        <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b px-4">
            <h2 className="truncate text-sm font-semibold text-foreground">{title}</h2>
            {action}
        </div>
        <dl className="m-0 flex flex-col px-4 py-0.5">{children}</dl>
    </Card>
);

/**
 * Label on the left, value on the right, a line under every row but the last. 36px high, so a row
 * holding small buttons or a badge (up to 28px) is as high as a row of text.
 */
export const ClientInfoRow: FC<{ label: ReactNode; children: ReactNode }> = ({ label, children }) => (
    <div className="flex min-h-9 items-center justify-between gap-4 border-b py-1 text-sm last:border-b-0" data-client-info-row>
        <dt className="shrink-0 text-muted-foreground">{label}</dt>
        <dd className="m-0 flex min-w-0 items-center justify-end gap-1 text-right font-medium text-foreground">
            {children}
        </dd>
    </div>
);

/** A value the client does not have. */
export const ClientInfoEmpty: FC = () => <span className="font-normal text-muted-foreground">—</span>;

/** As high as one line of value text, so a row keeps its height when the value arrives. */
export const ClientInfoValuePlaceholder: FC = () => <Skeleton className="inline-block h-4 w-20 align-middle" />;

/** A card while the client view's code is still downloading: the same frame and rows, every text a placeholder. */
export const ClientInfoCardSkeleton: FC<{ rows: number; action?: ReactNode }> = ({ rows, action }) => (
    <ClientInfoCard title={<Skeleton className="h-4 w-36" />} action={action}>
        {Array.from({ length: rows }).map((_, index) => (
            <ClientInfoRow key={index} label={<Skeleton className="h-4 w-24" />}>
                <ClientInfoValuePlaceholder />
            </ClientInfoRow>
        ))}
    </ClientInfoCard>
);
