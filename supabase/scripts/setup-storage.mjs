// Run only on an operator machine with node --env-file=.env.local
import {createClient} from "@supabase/supabase-js";

const {NEXT_PUBLIC_SUPABASE_URL:url,SUPABASE_SERVICE_ROLE_KEY:key}=process.env;
if(!url || !key) throw Error("Supabase 서버 설정을 확인하세요.");
const storage=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}).storage;
const types=["image/jpeg","image/png","image/webp"];
for(const [id,isPublic] of [["trace-evidence",false],["trace-public",true]]){
  let {data,error}=await storage.getBucket(id);
  if(error && (String(error.statusCode)==="404" || error.message==="Bucket not found")){
    const created=await storage.createBucket(id,{public:isPublic,fileSizeLimit:5242880,allowedMimeTypes:types});
    if(created.error) throw Error(id+" 생성 실패. Storage 권한을 확인하세요.");
    ({data,error}=await storage.getBucket(id));
  }
  if(error || data?.id!==id || data.public!==isPublic || Number(data.file_size_limit)!==5242880 ||
    data.allowed_mime_types?.length!==types.length || !types.every(t=>data.allowed_mime_types.includes(t)))
    throw Error(id+" 설정이 다르거나 조회가 실패했습니다. 기존 설정은 자동 변경하지 않습니다.");
  console.log(id,isPublic?"공개":"비공개","5 MiB JPEG PNG WebP 확인");
}
