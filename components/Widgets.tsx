"use client";
import { useState } from "react";
import { Product, bn, taka, CAT_EMOJI, compressImage, DIVISIONS, cleanPhoneInput, toAsciiDigits, calcDelivery } from "@/lib/ui";

// Shop profile logo (round) — real uploaded logo, else colored initial avatar.
export function ShopLogo({ name, logo, color, size = 48, radius }: {
  name: string; logo?: string; color?: string; size?: number; radius?: number;
}) {
  const r = radius ?? Math.round(size / 2);
  if (logo) return <img src={logo} alt={`${name} logo`} style={{ width: size, height: size, borderRadius: r, objectFit: "cover", flex: "0 0 auto", background: "#fff" }} />;
  return (
    <span aria-label={`${name} logo`} style={{
      width: size, height: size, borderRadius: r, flex: "0 0 auto", display: "inline-flex",
      alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 800,
      fontSize: Math.round(size * 0.42), background: `linear-gradient(135deg, ${color || "#007AFF"}, ${(color || "#007AFF")}88)`,
    }}>{(name || "দ").trim()[0]}</span>
  );
}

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
          <div style={{ color: "#8E8E93", fontSize: 11.5, fontWeight: 600, display: "flex", alignItems: "center", gap: 5, minWidth: 0 }}>
            <ShopLogo name={p.store_name} logo={p.store_logo_url} color={p.store_color} size={17} />
            <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {p.store_name.replace(" (ডেমো)", "")} · {p.store_district}
            </span>
          </div>
        )}
        <div style={{ marginTop: 4 }}>
          <span className="price">{taka(p.price)}</span>
          {p.old_price && <span className="old-price">{taka(p.old_price)}</span>}
        </div>
        <div style={{ fontSize: 11, color: "#636366", fontWeight: 700, marginTop: 2 }}>
          🚚 ডেলিভারিসহ মোট {taka(p.price + calcDelivery(
            { district: p.store_district, delivery_same: p.store_delivery_same, delivery_other: p.store_delivery_other, free_above: p.store_free_above },
            "courier", p.store_district || "", p.price))} থেকে
          {p.damadam_enabled !== false && p.store_damadam_enabled !== false &&
            <span className="pill pill-gold" style={{ marginLeft: 5 }}>🤝 দামাদামি হবে</span>}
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

export function DistrictGrid({ counts, selected, onPick, rows }: {
  counts: Record<string, number>; selected: string; onPick: (district: string) => void;
  rows?: { id: number; name: string; en: string; division: string; lat: number; lng: number; stores: number }[];
}) {
  const divisions = rows && rows.length
    ? [...new Set(rows.map((r) => r.division))].map((name) => ({
        name, en: name,
        districts: rows.filter((r) => r.division === name)
          .map((r) => ({ name: r.name, en: r.en, lat: r.lat, lng: r.lng })),
      }))
    : DIVISIONS;
  const [q, setQ] = useState("");
  const [openDiv, setOpenDiv] = useState<string | null>(null);
  const query = q.trim().toLowerCase();
  return (
    <div>
      <div className="searchbar" style={{ boxShadow: "0 1px 3px rgba(0,0,0,.06)", marginBottom: 10 }}>
        <span>🔍</span>
        <input placeholder="জেলা খুঁজুন… (যেমন: বান্দরবান / Bandarban)" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {divisions.map((div) => {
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

export function VerificationFields({ value, onChange }: { value: any; onChange: (patch: any) => void }) {
  const path = value.verify_path === "trade" ? "trade" : "facebook";
  const [showDoc, setShowDoc] = useState(!!value.doc_number);
  return (
    <div className="card" style={{ marginBottom: 11, background: "#F9F9FB", boxShadow: "none" }}>
      <b style={{ fontSize: 14.5 }}>🛡️ Seller Verification *</b>
      <div style={{ fontSize: 12.5, color: "#636366", fontWeight: 600, margin: "4px 0 11px", lineHeight: 1.55 }}>
        <b>Level 1</b> (দোকান live হতে): WhatsApp + Facebook Page (৫০০+ followers) অথবা Trade License।
        <b> দোকানের নাম আর Facebook Page / Trade License-এর নাম এক হতে হবে</b> — না মিললে
        দোকান live হবে না ও পণ্য যোগ করা যাবে না।
        তথ্য শুধু verification-এর জন্য, publicly দেখানো হবে না। Admin approve করলেই দোকান map-এ live হবে।
      </div>
      <div className="seg" style={{ marginBottom: 11 }}>
        <button type="button" className={path === "facebook" ? "active" : ""}
          onClick={() => onChange({ verify_path: "facebook" })}>Facebook Page ৫০০+</button>
        <button type="button" className={path === "trade" ? "active" : ""}
          onClick={() => onChange({ verify_path: "trade" })}>Trade License</button>
      </div>
      {path === "facebook" ? (
        <>
          <div style={{ fontSize: 12.5, color: "#636366", fontWeight: 600, marginBottom: 9, lineHeight: 1.55 }}>
            উপরে দেওয়া Facebook Page link-টি admin manually check করবেন।
            Page-এ কমপক্ষে <b>৫০০ followers</b> থাকতে হবে।
          </div>
          <div className="field"><label>Facebook Page-এর আসল নাম * (Page-এ যেভাবে দেখায়)</label>
            <input placeholder="যেমন: রহিম ফ্যাশন হাউস" value={value.fb_page_name || ""}
              onChange={(e) => onChange({ fb_page_name: e.target.value })} />
            <div className="field-hint">দোকানের নামের সাথে এই নাম মিলতে হবে।</div></div>
          <div className="field"><label>Page-এর followers সংখ্যা *</label>
            <input inputMode="numeric" placeholder="যেমন: 2500" value={value.fb_followers || ""}
              onChange={(e) => onChange({ fb_followers: toAsciiDigits(e.target.value).replace(/[^\d]/g, "") })} /></div>
        </>
      ) : (
        <>
          <div className="field"><label>Trade License-এ থাকা দোকানের নাম *</label>
            <input placeholder="License-এ যেভাবে লেখা আছে" value={value.trade_name || ""}
              onChange={(e) => onChange({ trade_name: e.target.value })} />
            <div className="field-hint">দোকানের নামের সাথে এই নাম মিলতে হবে।</div></div>
          <div className="field"><label>Trade License নম্বর *</label>
            <input placeholder="যেমন: TRAD/DNCC/012345/2026" value={value.trade_license || ""}
              onChange={(e) => onChange({ trade_license: e.target.value })} /></div>
          <ImageField label="Trade License-এর ছবি (শুধু admin দেখবেন)" value={value.trade_photo || ""}
            onChange={(v) => onChange({ trade_photo: v })} maxDim={900} />
        </>
      )}
      <div className="field"><label>bKash / Nagad নম্বর * (payment-এর জন্য)</label>
        <input placeholder="01XXXXXXXXX" inputMode="tel" value={value.bkash || ""}
          onChange={(e) => onChange({ bkash: cleanPhoneInput(e.target.value) })} /></div>

      <div style={{ borderTop: ".5px solid #E5E5EA", paddingTop: 11, marginTop: 4 }}>
        <label style={{ display: "flex", gap: 9, alignItems: "flex-start", fontSize: 13.5, fontWeight: 700, cursor: "pointer", lineHeight: 1.5 }}>
          <input type="checkbox" checked={showDoc} style={{ width: 19, height: 19, marginTop: 1, flex: "0 0 auto" }}
            onChange={(e) => { setShowDoc(e.target.checked); if (!e.target.checked) onChange({ doc_number: "", doc_photo: "" }); }} />
          <span>⭐ Level 2 Verified Pro হতে চাই (optional) — NID/Passport যাচাই
            <span style={{ display: "block", fontWeight: 600, color: "#636366", fontSize: 12 }}>
              বড় ✔ Verified badge পাবেন, Featured/Pro plan নিতে পারবেন। না দিলেও দোকান খুলতে পারবেন।
            </span>
          </span>
        </label>
        {showDoc && (
          <div style={{ marginTop: 11 }}>
            <div className="field"><label>ডকুমেন্ট অনুযায়ী পুরো নাম *</label>
              <input placeholder="যেমন: MD RAHIM UDDIN" value={value.verify_name || ""}
                onChange={(e) => onChange({ verify_name: e.target.value })} /></div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1.4fr", gap: 10 }}>
              <div className="field"><label>ডকুমেন্ট *</label>
                <select value={value.doc_type || "nid"} onChange={(e) => onChange({ doc_type: e.target.value })}>
                  <option value="nid">NID</option>
                  <option value="passport">Passport</option>
                </select></div>
              <div className="field"><label>ডকুমেন্ট নম্বর *</label>
                <input placeholder={value.doc_type === "passport" ? "Passport নম্বর" : "NID নম্বর"}
                  value={value.doc_number || ""} onChange={(e) => onChange({ doc_number: e.target.value })} /></div>
            </div>
            <div style={{ fontSize: 11.5, color: "#8E8E93", fontWeight: 600, marginBottom: 9 }}>
              🔒 পুরো নম্বর কাউকে দেখানো হয় না — শুধু শেষ ৪ সংখ্যা admin দেখতে পাবেন।
            </div>
            <ImageField label="ডকুমেন্টের ছবি (optional, শুধু admin দেখবেন)" value={value.doc_photo || ""}
              onChange={(v) => onChange({ doc_photo: v })} maxDim={900} />
          </div>
        )}
      </div>

      <label style={{ display: "flex", gap: 9, alignItems: "flex-start", fontSize: 13, fontWeight: 600, cursor: "pointer", lineHeight: 1.5, marginTop: 11 }}>
        <input type="checkbox" checked={!!value.agreement} style={{ width: 19, height: 19, marginTop: 1, flex: "0 0 auto" }}
          onChange={(e) => onChange({ agreement: e.target.checked })} />
        <span>আমি সম্মত: আসল পণ্য বিক্রি করবো, COD ও ডেলিভারির দায়িত্ব আমার,
          কোনো প্রতারণা করলে আমার account/dokan বন্ধ (ban) করা হতে পারে। *</span>
      </label>
    </div>
  );
}
