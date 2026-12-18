"use client";

import Image from "next/image";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {Icon} from "./ui";

export type PortraitInfo={name:string;portrait_bucket:string;portrait_path:string|null};

export function PublicImage({kind,bucket,path,alt,children}:{
  kind:"covers"|"portraits";bucket:string;path:string|null;alt:string;children:ReactNode;
}){
  const [failed,setFailed]=useState<string|null>(null);
  const origin=process.env.NEXT_PUBLIC_SUPABASE_URL;
  if(!origin || bucket!=="trace-public" || !path || path===failed ||
    !path.startsWith(kind+"/") || !/^(covers|portraits)\/[a-z0-9_-]{1,96}\.(jpg|jpeg|png|webp)$/.test(path)) return children;
  const cover=kind==="covers";
  return <Image unoptimized src={new URL("/storage/v1/object/public/trace-public/"+path,origin).href}
    alt={alt} width={cover?720:112} height={cover?480:112} className={cover?"case-cover":"case-portrait"}
    onError={()=>setFailed(path)}/>;
}

export function Portrait({person}:{person:PortraitInfo}){
  return <PublicImage kind="portraits" bucket={person.portrait_bucket} path={person.portrait_path}
    alt={person.name+" 인물 사진"}>
    <span className="case-portrait" aria-hidden><Icon name="people" size={26}/></span>
  </PublicImage>;
}

export function EvidenceImage({session,evidence,title}:{session:string;evidence:string;title:string}){
  const root=useRef<HTMLDivElement>(null);
  const [open,setOpen]=useState(false);
  const [attempt,retry]=useState(0);
  const [state,setState]=useState<{url?:string;message?:string;retry?:boolean}>({});
  useEffect(()=>{
    const panel=root.current?.closest("details");
    if(!panel) return;
    const toggle=()=>{
      setOpen(panel.open);
      setState({});
    };
    toggle();
    panel.addEventListener("toggle",toggle);
    return ()=>panel.removeEventListener("toggle",toggle);
  },[]);
  useEffect(()=>{
    if(!open) return;
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),12000);
    let active=true;
    async function load(){
      try {
        const params=new URLSearchParams({session,evidence});
        const response=await fetch("/api/evidence-image?"+params,{
          cache:"no-store",signal:controller.signal,credentials:"same-origin",
        });
        if(!active) return;
        if(response.status===404) return setState({message:"등록된 증거 이미지가 없습니다."});
        if(response.status===401) return setState({message:"로그인 상태를 확인해 주세요.",retry:true});
        if(!response.ok) throw Error();
        const data=await response.json();
        if(typeof data?.url!=="string") throw Error();
        if(active) setState({url:data.url});
      } catch {
        if(active) setState({message:"이미지를 불러오지 못했습니다.",retry:true});
      } finally {clearTimeout(timer);}
    }
    void load();
    return ()=>{active=false;clearTimeout(timer);controller.abort();};
  },[open,session,evidence,attempt]);
  return <div ref={root} className="clue-photo" aria-live="polite">
    {open && (state.url ?
      <Image key={attempt} unoptimized referrerPolicy="no-referrer" src={state.url}
        width={900} height={600} alt={title+" 증거 사진"}
        onError={()=>setState({message:"이미지 주소가 만료되었거나 파일을 열 수 없습니다.",retry:true})}/> :
      <span>{state.message ?? "증거 이미지 확인 중…"}</span>)}
    {open && (state.retry || state.url) &&
      <button type="button" onClick={()=>{setState({});retry(n=>n+1);}}>이미지 다시 불러오기</button>}
  </div>;
}
