import { getPublicData } from "@/lib/api/api";

/** A public (publicity) video: GET /v1/public/help-videos/{slug}. */
export type PublicVideo = {
  slug: string;
  title: string;
  summary: string;
  /** A YouTube id, when the video is on YouTube rather than on our server. */
  video: string | null;
  video_file: boolean;
  video_poster: boolean;
};

const PUBLIC_VIDEO_SLUG = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/;

/** Null when there is no such public video (never published, no longer public, or the API is down). */
export async function getPublicVideo(slug: string, locale: "en" | "bn" = "bn"): Promise<PublicVideo | null> {
  if (!PUBLIC_VIDEO_SLUG.test(slug)) return null;
  try {
    const response = await getPublicData(`/public/help-videos/${slug}?locale=${locale}`, { next: { revalidate: 60 } });
    const data = response?.data as Partial<PublicVideo> | undefined;
    if (response?.success !== true || typeof data?.slug !== "string" || typeof data.title !== "string") return null;
    return {
      slug: data.slug,
      title: data.title,
      summary: typeof data.summary === "string" ? data.summary : "",
      video: typeof data.video === "string" && /^[A-Za-z0-9_-]{11}$/.test(data.video) ? data.video : null,
      video_file: data.video_file === true,
      video_poster: data.video_poster === true,
    };
  } catch {
    return null;
  }
}
