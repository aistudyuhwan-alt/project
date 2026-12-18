export type Mode = "mock" | "ai" | "fallback" | "script";
export type VoiceInput = {
  style: string;
  followUp: boolean;
  variants: string[];
};

export interface VoiceProvider {
  choose(input: VoiceInput, signal: AbortSignal): Promise<number>;
}

export type InterviewLine = {
  id:number;
  request_id:string|null;
  suspect_id:string;
  role:"user"|"assistant";
  content:string;
  response_mode: Mode|null;
  presented_id:string|null;
};

export type DialogueInput={
  name:string;style:string;fact:string;question:string;
  history:{question:string;answer:string}[];
};

export interface DialogueProvider {
  generate(input:DialogueInput,signal:AbortSignal):Promise<string>;
}
