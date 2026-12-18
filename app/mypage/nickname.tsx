"use client";

import {useActionState,useState} from "react";
import {Button,Field,Notice} from "../ui";
import {rename} from "./actions";

export function Nickname({name}:{name:string}){
  const [result,action,busy]=useActionState(rename,"");
  const [value,setValue]=useState(name);
  const [edited,setEdited]=useState(false);
  return <form action={action} className="nickname" onSubmit={()=>setEdited(false)}>
    <Field label="닉네임" autoComplete="nickname" name="nickname" value={!edited && result==="saved"?name:value}
      maxLength={30} required readOnly={busy} onChange={e=>{setValue(e.target.value);setEdited(true);}}/>
    <Button type="submit" disabled={busy || (!edited && result==="saved") || value.trim()===name || !value.trim()}>{busy?"저장 중…":"변경 저장"}</Button>
    {!busy && !edited && result && <Notice error={result!=="saved"}>
      {result==="saved"?"닉네임을 저장했습니다.":result}
    </Notice>}
  </form>;
}
