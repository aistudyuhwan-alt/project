import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { ensureProfile, verifiedUser } from "@/lib/supabase/auth";
import { destination, loginPath, returnCookie } from "@/lib/supabase/paths";

export async function GET(request: Request) {
  const jar = await cookies();
  const next = destination(jar.get(returnCookie)?.value);
  const code = new URL(request.url).searchParams.get("code");
  let target = loginPath(next) + "&reason=callback";
  if (code && code.length <= 1024) {
    try {
      const client = await createClient();
      const { error } = await client.auth.exchangeCodeForSession(code);
      if (!error) {
        const user = await verifiedUser(client);
        if (user) {
          target = next;
          jar.set(returnCookie, "", { path: "/auth/callback", maxAge: 0 });
          await ensureProfile(client, user);
        }
      }
    } catch {
      // Do not log the authorization code or the provider response.
    }
  }
  const location = new URL(target, request.url);
  return new Response(null, { status: 303, headers: {
    Location: location.pathname + location.search,
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
  } });
}
