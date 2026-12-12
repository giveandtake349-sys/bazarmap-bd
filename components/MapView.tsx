"use client";
import { useEffect, useRef } from "react";
import type { Store } from "@/lib/ui";
import { bn, isLiveNow, isOpenNow } from "@/lib/ui";

const esc = (v: string) => String(v ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));

// Shop-name chip: round profile logo + shop name + live status.
// Tap opens the shop's product page directly (onSelect -> storefront).
function chipHtml(s: Store, sel: boolean): { html: string; w: number } {
  const name = s.name.replace(/\s*\(ডেমো\)\s*$/, "");
  const short = name.length > 18 ? name.slice(0, 17) + "…" : name;
  const logo = s.logo_url
    ? `<img class="shop-chip-logo" src="${esc(s.logo_url)}" alt="" />`
    : `<span class="shop-chip-logo shop-chip-initial" style="background:linear-gradient(135deg,${esc(s.color)},${esc(s.color)}88)">${esc(name.trim()[0] || "দ")}</span>`;
  const status = isLiveNow(s)
    ? `<small class="shop-chip-live">● LIVE</small>`
    : isOpenNow(s)
      ? `<small class="shop-chip-open">● খোলা</small>`
      : `<small class="shop-chip-rating">★ ${bn(s.rating || "—")}</small>`;
  const w = Math.min(230, 46 + short.length * 9 + 44);
  return {
    w,
    html: `<div class="shop-chip ${sel ? "selected" : ""}" title="${esc(s.name)}">${logo}<span class="shop-chip-name">${esc(short)}</span>${status}</div>`,
  };
}

export default function MapView({ stores, selected, onSelect, height = "52dvh", focus }: {
  stores: Store[]; selected: number | null; onSelect: (s: Store) => void; height?: string;
  focus?: { lat: number; lng: number; zoom?: number; key: number } | null;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const layerRef = useRef<any>(null);
  const cbRef = useRef(onSelect);
  cbRef.current = onSelect;
  const focusRef = useRef(focus);
  focusRef.current = focus;
  const dataRef = useRef({ stores, selected });
  dataRef.current = { stores, selected };

  useEffect(() => {
    if (focus && mapRef.current) {
      mapRef.current.flyTo([focus.lat, focus.lng], focus.zoom ?? 11, { duration: 0.9 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.key]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !ref.current || mapRef.current) return;
      const map = L.map(ref.current, { zoomControl: false }).setView([23.85, 90.35], 7);
      L.control.zoom({ position: "bottomright" }).addTo(map);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap", maxZoom: 18,
      }).addTo(map);
      mapRef.current = map;
      layerRef.current = L.layerGroup().addTo(map);
      map.on("zoomend moveend", () => draw(L));
      draw(L);
      setTimeout(() => map.invalidateSize(), 250);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function draw(L: any) {
    if (!layerRef.current || !mapRef.current) return;
    const { stores: list, selected: selId } = dataRef.current;
    layerRef.current.clearLayers();
    const zoom = mapRef.current.getZoom();
    // Overlap handling: fewer name chips at low zoom (live/featured/verified first),
    // all chips appear as you zoom in.
    const priority = [...list].sort((a, b) =>
      Number(isLiveNow(b)) - Number(isLiveNow(a)) ||
      Number(b.featured) - Number(a.featured) ||
      Number(b.verified) - Number(a.verified) ||
      (b.rating || 0) - (a.rating || 0));
    const limit = zoom < 8 ? 6 : zoom < 10 ? 12 : zoom < 12 ? 30 : 500;
    const shown = new Set(priority.slice(0, limit).map((s) => s.id));
    if (selId) shown.add(selId);
    const pts: [number, number][] = [];
    for (const s of list) {
      pts.push([s.lat, s.lng]);
      if (!shown.has(s.id)) {
        // tiny dot for hidden-at-this-zoom shops, still tappable
        const dot = L.divIcon({
          className: "pin-wrap",
          html: `<div class="shop-dot" style="background:${esc(s.color)}"></div>`,
          iconSize: [12, 12], iconAnchor: [6, 6],
        });
        L.marker([s.lat, s.lng], { icon: dot }).addTo(layerRef.current)
          .on("click", () => cbRef.current(s));
        continue;
      }
      const { html, w } = chipHtml(s, s.id === selId);
      const icon = L.divIcon({
        className: "pin-wrap", html, iconSize: [w, 34], iconAnchor: [Math.round(w / 2), 17],
      });
      L.marker([s.lat, s.lng], { icon, zIndexOffset: s.id === selId ? 1000 : isLiveNow(s) ? 500 : 0 })
        .addTo(layerRef.current)
        .on("click", () => cbRef.current(s));
    }
    if (pts.length && !selId && !focusRef.current) {
      mapRef.current.fitBounds(pts, { padding: [36, 36], maxZoom: 11 });
    }
  }

  useEffect(() => {
    (async () => {
      const L = (await import("leaflet")).default;
      draw(L);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stores, selected]);

  return <div ref={ref} style={{ height, width: "100%", zIndex: 0 }} />;
}

export function PinPicker({ lat, lng, onPick, center }: {
  lat: number; lng: number; onPick: (lat: number, lng: number) => void;
  center?: { lat: number; lng: number } | null;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef2 = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const cbRef = useRef(onPick);
  cbRef.current = onPick;

  useEffect(() => {
    let map: any;
    (async () => {
      const L = (await import("leaflet")).default;
      if (!ref.current) return;
      map = L.map(ref.current).setView([lat || center?.lat || 23.81, lng || center?.lng || 90.41], lat ? 13 : center ? 11 : 7);
      mapRef2.current = map;
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap" }).addTo(map);
      const icon = L.divIcon({
        className: "pin-wrap",
        html: `<div class="pin selected" style="background:#FF3B30"><span>📍</span></div>`,
        iconSize: [40, 40], iconAnchor: [20, 37],
      });
      if (lat) markerRef.current = L.marker([lat, lng], { icon }).addTo(map);
      map.on("click", (e: any) => {
        if (markerRef.current) markerRef.current.setLatLng(e.latlng);
        else markerRef.current = L.marker(e.latlng, { icon }).addTo(map);
        cbRef.current(e.latlng.lat, e.latlng.lng);
      });
      setTimeout(() => map.invalidateSize(), 250);
    })();
    return () => { if (map) map.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (center && mapRef2.current && !markerRef.current) {
      mapRef2.current.flyTo([center.lat, center.lng], 11, { duration: 0.8 });
    }
  }, [center?.lat, center?.lng]);

  return <div ref={ref} style={{ height: 210, width: "100%", borderRadius: 16, overflow: "hidden", zIndex: 0 }} />;
}
