import { useState } from "react";
import { currentLanguage } from "../components/DestinationCard";

const noteKey = (user: number, kind: string, id: string) => "roammin-journal-v21/" + user + "/" + kind + "/" + id;
function read(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value);
    return true;
  } catch { return false; }
}

export function VisitStamp({ user, id, label, onChange }: { user: number; id: string; label: string; onChange: () => void }) {
  const en = currentLanguage() === "en";
  const key = noteKey(user,"visit",id);
  const now = new Date();
  const today = [now.getFullYear(), String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
  const [date,setDate] = useState(() => read(key) ?? today);
  const [message,setMessage] = useState("");
  function save(value: string | null) {
    if (!write(key,value)) { setMessage(en ? "Could not save." : "暂时无法保存。"); return; }
    setDate(value ?? today); setMessage(value ? (en ? "Visit recorded." : "已记录到访。") : (en ? "Removed." : "已撤销到访。")); onChange();
  }
  return <form onSubmit={e=>{e.preventDefault();if(date && date<=today)save(date);}}>
    <label>{label}<input aria-label={en ? "Visit date for " + label : label + "到访日期"} type="date" value={date} max={today} required onChange={e=>setDate(e.target.value)}/></label>
    <button>{en ? "Record visit" : "记录到访"}</button>
    {read(key) && <button type="button" onClick={()=>save(null)}>{en ? "Undo" : "撤销"}</button>}
    <span role="status">{message}</span>
  </form>;
}
export const visitedDate = (user: number, id: string) => read(noteKey(user,"visit",id));
