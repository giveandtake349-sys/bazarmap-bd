"use client";
import { useState } from "react";
import { Product, bn, taka, CAT_EMOJI, compressImage, DIVISIONS } from "@/lib/ui";

export function HeartBtn({ active, onClick, small }: { active: boolean; onClick: () => void; small?: boolean }) {
  return (
    <button aria-label="পছন্দের তালিকায় রাখুন" onClick={(e) => { e.stopPropagation(); onClick(); }}
      className="heart-btn" style={small ? { width: 30, height: 30, fontSize: 15 } : undefined}>
      <span style={{ color: active ? "#FF2D55" : "#C7C7CC" }}>{active ? "♥" : "♡"}</span>
    </button>
  );
}

export function ProductCard({ p, onTap, fav, onFav }: {
  p: Product; onTap: (p: Product) => void; fav?: boolean; onFav?: (p: Product) => void;
}) {
  const discount = p.old_price && p.old_price > p.price
    ? Math.round(((p.old_price - p.price) / p.old_price) * 100) : 0;
  return (
    <div className="prod" onClick={() => onTap(p)}>
      <div className="prod-img">
        {p.image_url ? <img src={p.image_url} alt={p.name} /> : (CAT_EMOJI[p.category] || "🛍️")}
        {discount > 0 && <span className="discount-badge">-{bn(discount)}%</span>}
        {onFav && <span style={{ position: "absolute", top: 6, right: 6 }}><HeartBtn small active={!!fav} onClick={() => onFav(p)} /></span>}
      </div>
      <div style={{ padding: "9px 11px 11px" }}>
        <div className="prod-name">{p.name}</div>
        {p.store_name && (
          <div style={{ color: "#8E8E93", fontSize: 11.5, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {p.store_name.replace(" (ডেমো)", "")} · {p.store_district}
          </div>
        )}
        <div style={{ marginTop: 4 }}>
          <span className="price">{taka(p.price)}</span>
          {p.old_price && <span className="old-price">{taka(p.old_price)}</span>}
        </div>
        <div style={{ margin: "6px 0 8px" }}>
          {p.stock === "in" && <span className="pill pill-green">স্টকে আছে</span>}
          {p.stock === "low" && <span className="pill pill-gold">অল্প বাকি</span>}
          {p.stock === "out" && <span className="pill pill-red">স্টক শেষ</span>}
        </div>
        <button className="btn btn-primary" style={{ minHeight: 34, padding: "7px 10px", fontSize: 12.5, borderRadius: 10 }}
          onClick={(e) => { e.stopPropagation(); onTap(p); }}>
          অর্ডার করুন
        </button>
      </div>
    </div>
  );
}

export function ImageField({ label, value, onChange, maxDim = 640 }: {
  label: string; value: string; onChange: (v: string) => void; maxDim?: number;
}) {
  const [busy, setBusy] = useState(false);
  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try { onChange(await compressImage(file, maxDim)); } catch { /* ignore */ }
    setBusy(false);
  }
  return (
    <div className="field">
      <label>{label}</label>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        {value
          ? <img src={value} alt="" style={{ width: 46, height: 46, borderRadius: 12, objectFit: "cover", flex: "0 0 auto" }} />
          : <div style={{ width: 46, height: 46, borderRadius: 12, background: "#E8F3FF", display: "grid", placeItems: "center", fontSize: 19, flex: "0 0 auto" }}>🖼️</div>}
        <label className="btn btn-soft" style={{ flex: 1, cursor: "pointer" }}>
          {busy ? "ছবি তৈরি হচ্ছে…" : value ? "ছবি বদলান" : "ছবি upload করুন"}
          <input type="file" accept="image/*" style={{ display: "none" }}
            onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        {value && (
          <button type="button" className="btn btn-danger" style={{ width: 52, flex: "0 0 auto" }}
            onClick={() => onChange("")}>বাদ</button>
        )}
      </div>
      <input placeholder="অথবা ছবির https link দিন" style={{ marginTop: 7 }}
        value={value.startsWith("data:") ? "" : value}
        onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function DistrictGrid({ counts, selected, onPick }: {
  counts: Record<string, number>; selected: string; onPick: (district: string) => void;
}) {
  const [q, setQ] = useState("");
  const [openDiv, setOpenDiv] = useState<string | null>(null);
  const query = q.trim().toLowerCase();
  return (
    <div>
      <div className="searchbar" style={{ boxShadow: "0 1px 3px rgba(0,0,0,.06)", marginBottom: 10 }}>
        <span>🔍</span>
        <input placeholder="জেলা খুঁজুন… (যেমন: বান্দরবান / Bandarban)" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {DIVISIONS.map((div) => {
        const list = div.districts.filter((d) =>
          !query || d.name.includes(query) || d.en.toLowerCase().includes(query));
        if (!list.length) return null;
        const total = div.districts.reduce((a, d) => a + (counts[d.name] || 0), 0);
        const open = query ? true : openDiv === div.name;
        return (
          <div key={div.name} className="card" style={{ marginBottom: 9, padding: 0, overflow: "hidden" }}>
            <button onClick={() => setOpenDiv(open && !query ? null : div.name)}
              style={{ width: "100%", border: 0, background: "#fff", padding: "12px 14px", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 14.5, fontWeight: 800 }}>
              <span>{div.name} বিভাগ <span style={{ color: "#8E8E93", fontWeight: 600, fontSize: 12 }}>· {bn(div.districts.length)} জেলা</span></span>
              <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <span className="pill pill-blue">{bn(total)}টি দোকান</span>
                <span style={{ color: "#C7C7CC" }}>{open ? "▾" : "›"}</span>
              </span>
            </button>
            {open && (
              <div className="district-grid">
                {list.map((d) => (
                  <button key={d.name} onClick={() => onPick(d.name)}
                    className={`district-cell ${selected === d.name ? "active" : ""}`}>
                    <span className="district-name">{d.name}</span>
                    <span className={`pill ${(counts[d.name] || 0) > 0 ? "pill-green" : "pill-gray"}`}>
                      {bn(counts[d.name] || 0)}টি
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function SkeletonCards({ n = 3 }: { n?: number }) {
  return (
    <div style={{ display: "grid", gap: 10 }} aria-label="লোড হচ্ছে">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="store-card" style={{ pointerEvents: "none" }}>
          <div className="skeleton" style={{ width: 48, height: 48, borderRadius: 14, flex: "0 0 auto" }} />
          <div style={{ flex: 1 }}>
            <div className="skeleton" style={{ height: 14, width: "62%", borderRadius: 7 }} />
            <div className="skeleton" style={{ height: 11, width: "42%", borderRadius: 6, marginTop: 8 }} />
            <div className="skeleton" style={{ height: 18, width: "55%", borderRadius: 99, marginTop: 9 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon, title, sub, action }: {
  icon: string; title: string; sub?: string; action?: React.ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon}</div>
      <div style={{ fontWeight: 800, color: "#3A3A3C", fontSize: 15.5 }}>{title}</div>
      {sub && <div style={{ marginTop: 3 }}>{sub}</div>}
      {action && <div style={{ marginTop: 13 }}>{action}</div>}
    </div>
  );
}
