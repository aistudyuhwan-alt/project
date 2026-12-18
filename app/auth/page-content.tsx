import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/auth";
import { destination } from "@/lib/supabase/paths";
import AuthForm from "./form";

export type AuthProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AuthPage({ searchParams, signup = false }: AuthProps & { signup?: boolean }) {
  const params = await searchParams;
  const next = destination(params.next);
  if (await currentUser()) redirect(next);
  return <AuthForm signup={signup} next={next} expired={params.reason==="expired"} callbackFailed={params.reason === "callback"}/>;
}
