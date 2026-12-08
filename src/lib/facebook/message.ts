import { SITE_URL } from "@/lib/env";
import { newsPath } from "@/lib/format";

// Pure helpers shared by the server (publishing) and the editor (caption preview).

export type FacebookSettings = { hashtags: string; intro: string; default_post_type: "link" | "photo" };
export const DEFAULT_FB_SETTINGS: FacebookSettings = { hashtags: "#NagarkotNetwork #नगरकोटनेटवर्क", intro: "", default_post_type: "link" };

export const articleUrl = (n: { slug: string | null; id: number }) => `${SITE_URL}${newsPath(n)}`;

/** Default caption: intro, headline, summary, "read more" link, hashtags. */
export function buildFacebookMessage(n: { title: string; excerpt?: string | null; slug: string | null; id: number }, s: FacebookSettings): string {
  return [s.intro.trim(), n.title.trim(), n.excerpt?.trim(), `पूरा समाचार पढ्नुहोस्:\n${articleUrl(n)}`, s.hashtags.trim()]
    .filter(Boolean)
    .join("\n\n");
}
