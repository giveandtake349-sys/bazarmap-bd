"use client";
import { useEffect, useRef } from "react";
import type { Store } from "@/lib/ui";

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
        html: `<div class="pin ${sel ? "selected" : ""}" style="background:${s.color}"><span>${s.name.trim()[0] || "দ"}</span>${s.product_count ? `<i class="pin-badge">${s.product_count}</i>` : ""}</div>`,
        iconSize: sel ? [40, 40] : [32, 32], iconAnchor: sel ? [20, 37] : [16, 30],
      });
      const m = L.marker([s.lat, s.lng], { icon }).addTo(layerRef.current);
      m.on("click", () => cbRef.current(s));
      pts.push([s.lat, s.lng]);
    }
    if (pts.length && mapRef.current && !selected && !focusRef.current) {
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
