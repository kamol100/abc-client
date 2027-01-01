// Which video addresses the help reader will play. Kept free of React and of the server-side help engine.
const HOSTED_VIDEO = /^\/api\/help\/video\/[a-z0-9]+(?:[.-][a-z0-9]+)*\/(video|poster)$/;

/** Only our own help-video route, never an address from elsewhere. */
export function safeHostedHelpVideo(src: string | null | undefined, file: "video" | "poster"): string | null {
  return src && HOSTED_VIDEO.exec(src)?.[1] === file ? src : null;
}

export function safeHelpVideoSrc(src: string | null | undefined): string | null {
  if (!src) return null;
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return null;
  }
  if (url.origin !== "https://www.youtube-nocookie.com") return null;
  if (url.pathname.includes("..")) return null;
  if (url.searchParams.has("autoplay") || url.searchParams.get("autoplay") === "1") return null;
  return url.toString();
}
