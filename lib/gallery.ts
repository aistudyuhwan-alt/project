import "server-only";
import {createClient as createApi} from "@supabase/supabase-js";
import {createClient} from "@/lib/supabase/server";
import {requireUser} from "@/lib/supabase/auth";

import {loginPath} from "./supabase/paths";
import {redirect} from "next/navigation";
export const isId = (id: unknown): id is string => typeof id==="string" &&
  /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id);

export async function gallerySession(id: string, section="play") {
  const path = "/"+section+"/"+id;
  const user = await requireUser(path);
  if (!isId(id)) return null;
  const db = await createClient();
  const {data,error,status} = await db.from("game_sessions")
    .select("id,status,case_id,cases(slug,version,title,playable)")
    .eq("id",id).eq("user_id",user.id).maybeSingle<{
      status:string;case_id:string;cases:{slug:string;version:number;title:string;playable:boolean}|null
    }>();
  if (status===401) redirect(loginPath(path)+"&reason=expired");
  if (error) return {problem:"회차를 조회하지 못했습니다. 잠시 후 다시 시도해 주세요."} as const;
  if (!data) return null;
  const item = data.cases;
  if (!item || !["last-exhibition","early-bell"].includes(item.slug) || item.version!==1 ||
      (!item.playable && data.status==="active")) {
    return {problem:"현재 이용할 수 없는 사건입니다."} as const;
  }
  return {user,db,status:data.status,caseId:data.case_id,title:item.title,slug:item.slug};
}

// No browser session or shared cookie storage on this dedicated RPC client.
export function serverApi(){
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!key) return null;
  return createApi(process.env.NEXT_PUBLIC_SUPABASE_URL!,key,{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
  });
}

export async function galleryRpc(name: "trace_report" | "trace_progress" | "trace_turn" | "trace_scene" | "trace_begin" | "trace_gallery" | "trace_finish",
  userId: string, args: Record<string,string|number|boolean|null>) {
  const server=serverApi();
  if(!server) return {error:true,data:null};
  const rpc=server.rpc(name,{...args,p_user:userId});
  return name==="trace_turn" ? rpc.abortSignal(AbortSignal.timeout(6000)) : rpc;
}
