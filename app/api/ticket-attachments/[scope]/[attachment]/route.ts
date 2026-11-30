import { proxyTicketAttachment } from "@/lib/tickets/ticket-attachment-proxy";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ scope: string; attachment: string }> };

export async function GET(_request: Request, { params }: Context) {
    const { scope, attachment } = await params;
    return proxyTicketAttachment(scope, attachment);
}
