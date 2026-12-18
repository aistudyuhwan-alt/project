import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { loginPath } from "@/lib/supabase/paths";

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const guarded = /^\/(cases|play|results|mypage)(\/|$)/.test(pathname);
  let response = NextResponse.next({ request });
  const client = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(changes, headers) {
          const previous = response;
          for (const { name, value } of changes) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const cookie of previous.cookies.getAll()) response.cookies.set(cookie);
          for (const { name, value, options } of changes) response.cookies.set(name, value, options);
          for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
        },
      },
    },
  );

  const { data, error } = await client.auth.getClaims();
  if (guarded && (!data?.claims.sub || data.claims.is_anonymous)) {
    const url = new URL(loginPath(pathname + search), request.url);
    if (error) url.searchParams.set("reason","expired");
    const redirect = NextResponse.redirect(url, 303);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    response = redirect;
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/", "/cases/:path*", "/play/:path*", "/results/:path*", "/mypage/:path*", "/login", "/signup"],
};
