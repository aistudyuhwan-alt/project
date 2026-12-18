export type Note = {body:string;revision:number;saved_at:string|null};
export type Editor = {
  base:Note;
  draft:string;
  state:"clean"|"waiting"|"saving"|"failed"|"conflict";
};
export type Change =
  | {type:"edit";text:string}
  | {type:"save"|"retry"|"failed"|"accept"}
  | {type:"received";note:Note}
  | {type:"response";note:Note;sent:string};

export function validNote(note:unknown):note is Note {
  if (!note || typeof note!=="object") return false;
  const {body,revision,saved_at} = note as Note;
  return typeof body==="string" && Array.from(body).length<=2000 &&
    Number.isSafeInteger(revision) && revision>=0 &&
    (saved_at===null || (typeof saved_at==="string" && Number.isFinite(Date.parse(saved_at))));
}

export function initialNote(base:Note):Editor {
  return {base,draft:base.body,state:"clean"};
}

export function transition(editor:Editor,change:Change):Editor {
  const {base,draft,state}=editor;
  switch(change.type) {
    case "edit":
      return {base,draft:change.text,state:state==="saving" ? state :
        state==="conflict" && change.text!==base.body ? state :
        change.text===base.body && state==="clean" ? "clean" : "waiting"};
    case "save": return {...editor,state:"saving"};
    case "retry": return {...editor,state:"waiting"};
    case "failed": return state==="saving" ? {...editor,state:"failed"} : editor;
    case "accept": return initialNote(base);
    case "received":
      if(change.note.revision<=base.revision) return editor;
      if(state==="clean" || draft===change.note.body) return initialNote(change.note);
      return {base:change.note,draft,state:"conflict"};
    case "response":
      if(change.note.revision<base.revision) return editor;
      if(change.note.body===draft) return initialNote(change.note);
      return {base:change.note,draft,state:change.note.body===change.sent ? "waiting" : "conflict"};
  }
}
