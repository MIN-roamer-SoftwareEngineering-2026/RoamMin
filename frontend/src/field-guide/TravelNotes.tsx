import { useState } from "react";
import { Link } from "react-router-dom";
import { currentLanguage } from "../components/DestinationCard";
import { DESTINATION_SAMPLES } from "../data/destinations";
import type { TripPlaceDay } from "../types";
import "./travel-notes.css";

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

export function FavoriteNote({ user, id }: { user: number; id: string }) {
  const en = currentLanguage() === "en";
  const key = noteKey(user, "wish", id);
  const [saved, setSaved] = useState(() => read(key));
  const [draft, setDraft] = useState(saved ?? "");
  const [status, setStatus] = useState("");
  function save(value: string | null) {
    if (!write(key, value)) { setStatus(en ? "Browser storage is unavailable." : "浏览器暂时无法保存。"); return; }
    setSaved(value); setDraft(value ?? ""); setStatus(value === null ? (en ? "Removed." : "已移除。") : (en ? "Saved." : "已保存。"));
  }
  return <details className="fg-note"><summary>{saved === null ? (en ? "Save this place" : "收藏地点") : (en ? "Saved place" : "已收藏的地点")}</summary>
    <form onSubmit={event => {event.preventDefault(); save(draft.trim());}}>
      <label>{en ? "Why would you like to visit? (optional)" : "为什么想去？（选填）"}
        <input maxLength={160} value={draft} onChange={event => setDraft(event.target.value)} /></label>
      <button type="submit">{en ? "Save" : "保存收藏"}</button>
      {saved !== null && <button type="button" onClick={() => save(null)}>{en ? "Remove" : "取消收藏"}</button>}
      <span role="status">{status}</span>
    </form>
  </details>;
}
export function FavoritePlaces({ user }: { user: number }) {
  const lang = currentLanguage();
  const saved = DESTINATION_SAMPLES.map(place => ({ place, note: read(noteKey(user, "wish", place.id)) })).filter(item => item.note !== null);
  if (!saved.length) return null;
  return <details className="fg-note"><summary>{lang === "en" ? "Saved places" : "我收藏的地点"} · {saved.length}</summary>
    <ul>{saved.map(({ place, note }) => <li key={place.id}><Link to={"/destinations/" + place.id}>{place.name[lang]}</Link>{note && " · " + note}</li>)}</ul>
  </details>;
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

function RainDay({ user, trip, day }: { user:number; trip:number; day:number }) {
  const en = currentLanguage() === "en";
  const key = noteKey(user,"rain",trip + "/" + day);
  function initial(): { text:string; active:boolean } {
    try { const data = JSON.parse(read(key) ?? "null"); if (data && typeof data.text === "string") return {text:data.text,active:data.active === true}; } catch { /* No local entry. */ }
    return {text:"", active:false};
  }
  const [saved,setSaved] = useState(initial);
  const [text,setText] = useState(saved.text);
  const [status,setStatus] = useState("");
  function update(value:string,active:boolean) {
    const next = {text:value,active};
    if (!write(key,value ? JSON.stringify(next) : null)) { setStatus(en ? "Could not save." : "暂时无法保存。"); return; }
    setSaved(next); setText(value); setStatus(en ? "Updated." : "已更新。");
  }
  return <form onSubmit={e => {e.preventDefault(); if(text.trim()) update(text.trim(),saved.active);}}>
    <label>{en ? "Day " + (day+1) : "第 " + (day+1) + " 天"}<input maxLength={80} required placeholder={en ? "Indoor place or activity" : "备选地点或活动"} value={text} onChange={e=>setText(e.target.value)}/></label>
    <button>{en?"Save":"保存"}</button>
    {saved.text && <><button type="button" aria-pressed={saved.active} onClick={()=>update(saved.text,!saved.active)}>{saved.active?(en?"Use original plan":"恢复原安排"):(en?"Use rain plan":"采用备选")}</button><button type="button" onClick={()=>update("",false)}>{en?"Remove":"删除"}</button></>}
    <span role="status">{status} {saved.active && (en?"Rain plan in use":"已采用雨天备选")}</span>
  </form>;
}
export function RainNotes({ user, trip, days, tripLength }: {user:number;trip:number;days:TripPlaceDay[];tripLength:number}) {
  const en = currentLanguage() === "en";
  const last = Math.min(365,Math.max(1,tripLength,...days.map(day=>day.dayIndex+1)));
  const [day,setDay] = useState(0);
  return <details className="fg-note"><summary>{en?"My rainy-day alternatives":"我的雨天备选"}</summary>
    <select aria-label={en?"Trip day":"选择行程日"} value={day} onChange={e=>setDay(Number(e.target.value))}>{Array.from({length:last},(_,i)=><option value={i} key={i}>{en?"Day "+(i+1):"第 "+(i+1)+" 天"}</option>)}</select>
    <RainDay key={day} trip={trip} user={user} day={day}/>
  </details>;
}
