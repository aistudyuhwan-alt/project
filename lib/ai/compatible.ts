import type { VoiceInput, VoiceProvider } from "./types";

// Only the caller in server-only index.ts reads the environment or provides credentials.
export function compatible(base:string, model:string, key:string):VoiceProvider {
  return {
    async choose(input:VoiceInput, signal:AbortSignal) {
      const url = new URL(base.replace(/\/+$/, "")+"/chat/completions");
      if (url.protocol!=="https:" || url.username || url.password || url.search || url.hash ||
          !key || !model) throw Error("Invalid provider settings");

      const response = await fetch(url,{
        method:"POST", redirect:"error", cache:"no-store", signal,
        headers:{"Content-Type":"application/json", Authorization:"Bearer "+key},
        body:JSON.stringify({
          model, max_tokens:32,
          messages:[
            {role:"system",content:"한국어 추리극의 대사 편집자다. style과 후속 질문 여부에 맞는 가장 자연스러운 variants 항목을 고른다. 0부터 시작하는 인덱스 숫자 하나만 출력한다."},
            {role:"user",content:JSON.stringify({style:input.style,followUp:input.followUp,variants:input.variants})},
          ],
        }),
      });
      if (!response.ok || !response.body) throw Error("Provider unavailable");
      const reader=response.body.getReader();
      const decoder=new TextDecoder();
      let size=0, text="";
      while(true) {
        const chunk=await reader.read();
        if(chunk.done) break;
        size+=chunk.value.byteLength;
        if(size>32768) {
          await reader.cancel();
          throw Error("Response too large");
        }
        text+=decoder.decode(chunk.value,{stream:true});
      }
      const value:unknown=JSON.parse(text+decoder.decode())?.choices?.[0]?.message?.content;
      if(typeof value!=="string" || value.length>8 || !/^[0-9]$/.test(value.trim()) ||
         Number(value)>=input.variants.length) throw Error("Invalid choice");
      return Number(value);
    },
  };
}
