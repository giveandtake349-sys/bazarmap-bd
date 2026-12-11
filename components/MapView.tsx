"use client";
import { useEffect, useRef } from "react";
import type { Store } from "@/lib/ui";

export default function MapView({ stores, selected, onSelect, height = "52dvh" }: {
  stores: Store[]; selected: number | null; onSelect: (s: Store) => void; height?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const layerRef = useRef<any>(null);
  const cbRef = useRef(onSelect);
  cbRef.current = onSelect;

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
      draw(L);
      setTimeout(() => map.invalidateSize(), 250);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function draw(L: any) {
    if (!layerRef.current) return;
    layerRef.current.clearLayers();
    const pts: [number, number][] = [];
    for (const s of stores) {
      const sel = s.id === selected;
      const icon = L.divIcon({
        className: "pin-wrap",
        html: `<div class="pin ${sel ? "selected" : ""}" style="background:${s.color}"><span>${s.name.trim()[0] || "দ"}</span></div>`,
        iconSize: sel ? [46, 46] : [38, 38], iconAnchor: sel ? [23, 42] : [19, 35],
      });
      const m = L.marker([s.lat, s.lng], { icon }).addTo(layerRef.current);
      m.on("click", () => cbRef.current(s));
      pts.push([s.lat, s.lng]);
    }
    if (pts.length && mapRef.current && !selected) {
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

export function PinPicker({ lat, lng, onPick }: { lat: number; lng: number; onPick: (lat: number, lng: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const markerRef = useRef<any>(null);
  const cbRef = useRef(onPick);
  cbRef.current = onPick;

  useEffect(() => {
    let map: any;
    (async () => {
      const L = (await import("leaflet")).default;
      if (!ref.current) return;
      map = L.map(ref.current).setView([lat || 23.81, lng || 90.41], lat ? 13 : 7);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap" }).addTo(map);
      const icon = L.divIcon({
        className: "pin-wrap",
        html: `<div class="pin selected" style="background:#FF3B30"><span>📍</span></div>`,
        iconSize: [46, 46], iconAnchor: [23, 42],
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

  return <div ref={ref} style={{ height: 240, width: "100%", borderRadius: 18, overflow: "hidden", zIndex: 0 }} />;
}
