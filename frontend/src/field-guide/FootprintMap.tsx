import { useEffect, useRef } from "react";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useNavigate } from "react-router-dom";
import type { Destination } from "../data/destinations";
import { currentLanguage } from "../components/DestinationCard";

export function FootprintMap({ places }: {places: Destination[]}) {
  const host = useRef<HTMLDivElement>(null);
  const go = useNavigate();
  const lang = currentLanguage();
  useEffect(()=>{
    if (!host.current) return;
    const map = L.map(host.current, {zoomAnimation:false, fadeAnimation:false, markerZoomAnimation:false}).setView([26.08,119.3],10);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    const points:L.LatLngTuple[]=[];
    for (const place of places) {
      const coords:L.LatLngTuple=[place.coords.lat,place.coords.lng];
      const label=document.createElement("span"); label.textContent=place.name[lang];
      const icon=L.divIcon({className:"",html:'<div class="fg-foot-pin"></div>',iconAnchor:[7,15]});
      L.marker(coords,{icon,title:place.name[lang],alt:place.name[lang]}).addTo(map).bindTooltip(label)
        .on("click",()=>go("/destinations/"+encodeURIComponent(place.id)));
      points.push(coords);
    }
    if(points.length) map.fitBounds(L.latLngBounds(points),{maxZoom:13,padding:[28,28],animate:false});
    let active=true;
    const observer=new ResizeObserver(()=>{if(active) map.invalidateSize({pan:false});}); observer.observe(host.current);
    return ()=>{active=false;observer.disconnect();map.stop();map.remove();};
  },[places,lang,go]);
  return <div ref={host} className="fg-foot-map" aria-label={lang==="en"?"Trip destinations map":"福州足迹图"}/>;
}
