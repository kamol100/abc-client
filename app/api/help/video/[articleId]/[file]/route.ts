import { auth } from "@/auth/auth";
import { requestForwardHeaders } from "@/lib/auth/request-forward-headers";

const ARTICLE_ID = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/;
const TYPES: Record<string, string> = { video: "video/mp4", poster: "image/jpeg" };
// What a player needs to seek: the API answers a Range request with 206 and these headers.
const PASSED = ["content-length", "content-range", "accept-ranges", "last-modified", "etag"];

function hidden(status = 404): Response {
  return new Response(null, { status, headers: { "Cache-Control": "private, no-store" } });
}

/**
 * A help video kept on our own server, or its thumbnail. The browser cannot send the API token
 * from a <video> tag, so this route adds it and streams the API's answer through. The API decides
 * whether this person may see the article the video belongs to.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ articleId: string; file: string }> },
) {
  const { articleId, file } = await context.params;
  const type = TYPES[file];
  if (!type || !ARTICLE_ID.test(articleId)) return hidden();
  const session = (await auth()) as { token?: string } | null;
  if (!session?.token) return hidden(401);

  const headers: Record<string, string> = {
    Authorization: `Bearer ${session.token}`,
    "X-Requested-With": "XMLHttpRequest",
    ...(await requestForwardHeaders()),
  };
  const range = request.headers.get("range");
  if (range && /^bytes=\d*-\d*$/.test(range)) headers.Range = range;

  let upstream: Response;
  try {
    upstream = await fetch(`${process.env.NEXTAPI_URL}/api/v1/help-library/${articleId}/${file}`, {
      headers, cache: "no-store", signal: request.signal,
    });
  } catch {
    return hidden(502);
  }
  // Anything but the file itself (no access, no such video, an error page) is hidden.
  if ((upstream.status !== 200 && upstream.status !== 206) || !upstream.headers.get("content-type")?.startsWith(type)) {
    await upstream.body?.cancel();
    return hidden();
  }

  const out = new Headers({
    "Content-Type": type,
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
    Vary: "Cookie",
  });
  for (const name of PASSED) {
    const value = upstream.headers.get(name);
    if (value) out.set(name, value);
  }
  return new Response(upstream.body, { status: upstream.status, headers: out });
}
