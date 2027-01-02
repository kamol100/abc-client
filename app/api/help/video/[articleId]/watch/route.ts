import { auth } from "@/auth/auth";
import { requestForwardHeaders } from "@/lib/auth/request-forward-headers";

const ARTICLE_ID = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/;
const MAX_BODY = 1024;

function done(status = 204): Response {
  return new Response(null, { status, headers: { "Cache-Control": "private, no-store" } });
}

/**
 * The help video player's running total of seconds played (tutorial statistics). The page sends it
 * with `keepalive` while it unloads, when it cannot add the API token itself, so this route adds it.
 * The API decides whether the report is kept; the page never needs an answer.
 */
export async function POST(request: Request, context: { params: Promise<{ articleId: string }> }) {
  const { articleId } = await context.params;
  if (!ARTICLE_ID.test(articleId)) return done(404);
  const session = (await auth()) as { token?: string } | null;
  if (!session?.token) return done(401);
  const body = await request.text();
  if (body.length > MAX_BODY) return done(413);

  try {
    const upstream = await fetch(`${process.env.NEXTAPI_URL}/api/v1/help-library/${articleId}/watch`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.token}`,
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
        ...(await requestForwardHeaders()),
      },
      body,
      cache: "no-store",
    });
    await upstream.body?.cancel();
    return done(upstream.ok ? 204 : upstream.status);
  } catch {
    return done(502);
  }
}
