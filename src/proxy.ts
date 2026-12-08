import { createServerClient } from "@supabase/ssr";
import { timedFetch } from "@/lib/supabase/fetch";
import { NextResponse, type NextRequest } from "next/server";

// Keeps the admin's Supabase login session fresh and bounces logged-out users to the login page.
// Real authorization happens in the admin layout and in the database (RLS); this is only the fast path.
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    global: { fetch: timedFetch },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(toSet, headers) {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const isLogin = request.nextUrl.pathname.startsWith("/admin/login");
  if (!data?.claims && !isLogin) {
    const to = new URL("/admin/login", request.url);
    if (request.method === "GET" && request.nextUrl.pathname !== "/admin") to.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(to);
  }
  return response;
}

export const config = { matcher: ["/admin/:path*"] };
