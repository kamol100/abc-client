import { requestForwardHeaders } from "@/lib/auth/request-forward-headers";

const SLUG = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/;
const TYPES: Record<string, string> = { video: "video/mp4", poster: "image/jpeg" };
// What a player needs to seek: the API answers a Range request with 206 and these headers.
const PASSED = ["content-length", "content-range", "accept-ranges", "last-modified", "etag"];

function hidden(status = 404): Response {
  return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * A public (publicity) video or its thumbnail, for anyone who has the link: no sign-in and no
 * token. The API serves only published videos an editor marked public; all else is a 404.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string; file: string }> },
) {
  const { slug, file } = await context.params;
  const type = TYPES[file];
  if (!type || !SLUG.test(slug)) return hidden();

  const headers: Record<string, string> = {
    "X-Requested-With": "XMLHttpRequest",
    ...(await requestForwardHeaders()),
  };
  const range = request.headers.get("range");
  if (range && /^bytes=\d*-\d*$/.test(range)) headers.Range = range;

  let upstream: Response;
  try {
    upstream = await fetch(`${process.env.NEXTAPI_URL}/api/v1/public/help-videos/${slug}/${file}`, {
      headers, cache: "no-store", signal: request.signal,
    });
  } catch {
    return hidden(502);
  }
  if ((upstream.status !== 200 && upstream.status !== 206) || !upstream.headers.get("content-type")?.startsWith(type)) {
    await upstream.body?.cancel();
    return hidden();
  }

  const out = new Headers({
    "Content-Type": type,
    "Cache-Control": "public, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  });
  for (const name of PASSED) {
    const value = upstream.headers.get(name);
    if (value) out.set(name, value);
  }
  return new Response(upstream.body, { status: upstream.status, headers: out });
}
