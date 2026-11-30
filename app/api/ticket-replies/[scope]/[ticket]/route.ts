import { proxyTicketReply } from "@/lib/tickets/ticket-attachment-proxy";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ scope: string; ticket: string }> };

export async function POST(request: Request, { params }: Context) {
    const { scope, ticket } = await params;
    return proxyTicketReply(request, scope, ticket);
}
