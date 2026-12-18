import {requireUser} from "@/lib/supabase/auth";
import {Title} from "../ui";
import Catalog from "./gallery";

export default async function Cases(){
  await requireUser("/cases");
  return <main className="wrap page stack">
    <Title tag="CASE ARCHIVE">사건 목록</Title>
    <Catalog/>
  </main>;
}
