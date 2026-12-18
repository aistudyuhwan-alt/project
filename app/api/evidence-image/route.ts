import {currentUser} from "@/lib/supabase/auth";
import {isId,serverApi} from "@/lib/gallery";

const reply=(status:number,body:object={})=>Response.json(body,{status,headers:{
  "Cache-Control":"private, no-store, max-age=0",
  "Referrer-Policy":"no-referrer",
  "Vary":"Cookie",
}});

export async function GET(request:Request){
  const params=new URL(request.url).searchParams;
  const session=params.get("session"), evidence=params.get("evidence");
  if(!session || !isId(session) || !evidence || !isId(evidence)) return reply(400);
  try {
    const user=await currentUser();
    if(!user) return reply(401);
    const api=serverApi();
    if(!api) return reply(503);
    const {data,error}=await api.rpc("trace_evidence_image",{
      p_user:user.id,p_session:session,p_evidence:evidence,
    });
    if(error) return reply(503);
    // Missing, undiscovered and foreign records must look identical.
    if(!data) return reply(404);
    if(data.bucket!=="trace-evidence" || typeof data.path!=="string" ||
      !/^files\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$/.test(data.path))
      return reply(503);
    const signed=await api.storage.from(data.bucket).createSignedUrl(data.path,60);
    if(signed.error || !signed.data?.signedUrl) return reply(503);
    const url=new URL(signed.data.signedUrl);
    if(url.origin!==new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).origin ||
      url.pathname!=="/storage/v1/object/sign/trace-evidence/"+data.path || !url.searchParams.has("token"))
      return reply(503);
    return reply(200,{url:url.href});
  } catch {
    return reply(503);
  }
}
