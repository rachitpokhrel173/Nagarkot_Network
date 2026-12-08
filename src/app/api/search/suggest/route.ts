import { searchSuggestions } from "@/lib/queries";
import { newsPath } from "@/lib/format";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q")?.slice(0, 60) ?? "";
  const items = q.trim().length < 2 ? [] : (await searchSuggestions(q)).map((n) => ({ title: n.title, href: newsPath(n) }));
  return Response.json({ items }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=60" } });
}
