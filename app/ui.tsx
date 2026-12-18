import type {ComponentProps,ReactNode} from "react";

const paths = {
 print:"M4 8a9 9 0 0 1 16 0M2 15v-3m20 3v-3M5 19c2-3-1-8 3-11s10 0 10 4q0 5 2 7M8 21q2-4 1-9a3 3 0 0 1 6 0q0 7 2 10M12 12q1 5-1 11",
 arrow:"M4 12h16m-7-7 7 7-7 7",
 file:"M3 6q0-2 2-2h5l2 3h7q2 0 2 2v9q0 2-2 2H5q-2 0-2-2zM3 10h18",
 clock:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2",
 people:"M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 20v-1a7 5 0 0 1 14 0v1M17 5q6 3 0 6m2 4q3 1 3 5",
 search:"M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0m-2 6 6 6",
 note:"M5 3h14v18H5zM9 8h6m-6 4h6m-6 4h3",
 chat:"M21 12a9 9 0 0 1-13 8l-6 2 2-6a9 9 0 1 1 17-4M8 11h8m-8 4h5",
 info:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.3",
 difficulty:"M5 19v-4m6 4V9m6 10V4",
 close:"M6 6l12 12M18 6 6 18",
};
export function Icon({name,size=18}:{name:keyof typeof paths;size?:number}){
 return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={paths[name]}/></svg>
}
export function Button({className="",...props}:ComponentProps<"button">){
 return <button type="button" className={"btn "+className} {...props}/>
}
export function Field({label,...props}:ComponentProps<"input">&{label:string}){
 return <label>{label}<input {...props}/></label>
}
export function EvidenceCard({title,body,source,time,children}:{children?:ReactNode;title:string;body:string;source?:string;time:string}){
 return <details className="evidence"><summary>{title}</summary>{children}<p>{body}</p>
   <p className="stamp">{source} · 수집 시각 <time dateTime={time}>
     {new Date(time).toLocaleString("ko-KR",{timeZone:"Asia/Seoul",hour:"2-digit",minute:"2-digit",hour12:false})}
   </time></p>
 </details>
}
export function Notice({children,error=false}:{children:ReactNode;error?:boolean}){
 return <p className={error?"error":"notice"} role={error?"alert":"status"}><Icon name="info"/>{children}</p>
}
export function Empty({children}:{children:ReactNode}){return <div className="empty"><Icon name="file" size={32}/>{children}</div>}
export function Loading(){return <div className="empty" role="status"><span className="spin"/>기록을 불러오는 중…</div>}
export function Title({children,tag}:{children:ReactNode;tag:string}){return <><small>{tag}</small><h1>{children}</h1></>}
