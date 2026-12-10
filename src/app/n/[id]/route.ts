import { getSlugById } from "@/lib/queries";
import { newsPath } from "@/lib/format";
import { SITE_URL } from "@/lib/env";

/**
 * Short article link: /n/123 → /news/<slug>. Used in Facebook captions, where a Nepali slug
 * would otherwise show as a wall of %E0%A4… characters. Follows slug renames, since it looks the slug up by id.
 */
export async function GET(_req: Request, ctx: RouteContext<"/n/[id]">) {
  const raw = (await ctx.params).id;
  const id = /^\d{1,12}$/.test(raw) ? Number(raw) : NaN;
  const slug = Number.isSafeInteger(id) ? await getSlugById(id) : null;
  if (!slug) return Response.redirect(SITE_URL, 302);
  return new Response(null, { status: 301, headers: { Location: `${SITE_URL}${newsPath({ slug, id })}` } });
}
