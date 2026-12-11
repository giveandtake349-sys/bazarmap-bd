"use client";
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import ShopSheet from "@/components/ShopSheet";
import { Store, bn, taka, TYPE_BN, CAT_BN, CATEGORIES, DISTRICTS, ownerToken, isOpenNow } from "@/lib/ui";

const MapView = dynamic(() => import("@/components/MapView"), { ssr: false });
const PinPicker = dynamic(() => import("@/components/MapView").then((m) => m.PinPicker), { ssr: false });

type Tab = "map" | "shops" | "add" | "mine" | "more";

export default function Home() {
  const [tab, setTab] = useState<Tab>("map");
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Store | null>(null);
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("All");
  const [district, setDistrict] = useState("সব জেলা");
  const [type, setType] = useState("all");
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  async function load() {
    const r = await fetch("/api/stores");
    const d = await r.json();
    setStores(d.stores || []); setLoading(false);
  }
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stores.filter((s) =>
      (cat === "All" || s.category === cat) &&
      (district === "সব জেলা" || s.district === district) &&
      (type === "all" || s.type === type) &&
      (!q || `${s.name} ${s.area} ${s.district} ${s.category} ${CAT_BN[s.category] || ""} ${s.product_names}`.toLowerCase().includes(q))
    );
  }, [stores, query, cat, district, type]);

  const flash = (ok: boolean, text: string) => { setNotice({ ok, text }); setTimeout(() => setNotice(null), 4500); };

  return (
    <div className="app">
      {tab === "map" && (
        <div>
          <div style={{ position: "relative" }}>
            <MapView stores={filtered} selected={selected?.id ?? null} onSelect={setSelected} height="50dvh" />
            <div style={{ position: "absolute", top: 10, left: 10, right: 10, zIndex: 600 }}>
              <div className="searchbar">
                <span>🔍</span>
                <input placeholder="দোকান, পণ্য বা এলাকা খুঁজুন…" value={query} onChange={(e) => setQuery(e.target.value)} />
                {query && <button onClick={() => setQuery("")} style={{ border: 0, background: "#E5E5EA", borderRadius: "50%", width: 22, height: 22, fontWeight: 800 }}>✕</button>}
              </div>
              <div className="chips" style={{ marginTop: 6 }}>
                {["All", ...CATEGORIES].map((c) => (
                  <button key={c} className={`chip ${cat === c ? "active" : ""}`} onClick={() => setCat(c)}>
                    {c === "All" ? "সব" : CAT_BN[c]}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="pad" style={{ paddingTop: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <h1 className="large-title" style={{ fontSize: 24 }}>BazarMap BD</h1>
              <span className="pill pill-green">● {bn(filtered.length)}টি দোকান</span>
            </div>
            <p className="subtitle">Pin-এ click করে দোকান দেখুন, WhatsApp-এ সরাসরি message করুন।</p>
            {notice && <div className={`notice ${notice.ok ? "notice-ok" : "notice-err"}`}>{notice.text}</div>}
            <StoreList stores={filtered} loading={loading} onSelect={setSelected} />
          </div>
        </div>
      )}

      {tab === "shops" && (
        <div className="pad">
          <h1 className="large-title">দোকানসমূহ</h1>
          <p className="subtitle">সারা বাংলাদেশের দোকান এক জায়গায়</p>
          <div className="searchbar" style={{ boxShadow: "0 1px 3px rgba(0,0,0,.06)", marginBottom: 10 }}>
            <span>🔍</span>
            <input placeholder="দোকান, পণ্য বা এলাকা খুঁজুন…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="chips">
            {["All", ...CATEGORIES].map((c) => (
              <button key={c} className={`chip ${cat === c ? "active" : ""}`} onClick={() => setCat(c)}>{c === "All" ? "সব" : CAT_BN[c]}</button>
            ))}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 }}>
            <div className="field" style={{ margin: 0 }}>
              <select value={district} onChange={(e) => setDistrict(e.target.value)}>
                <option>সব জেলা</option>
                {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
              </select>
            </div>
            <div className="field" style={{ margin: 0 }}>
              <select value={type} onChange={(e) => setType(e.target.value)}>
                <option value="all">সব ধরন</option>
                <option value="real">আসল দোকান</option>
                <option value="facebook">ফেসবুক দোকান</option>
                <option value="virtual">ভার্চুয়াল দোকান</option>
              </select>
            </div>
          </div>
          <StoreList stores={filtered} loading={loading} onSelect={setSelected} />
        </div>
      )}

      {tab === "add" && <AddStore onDone={(s) => { load(); flash(true, "🎉 আপনার দোকান BazarMap-এ যোগ হয়েছে! এখন পণ্য যোগ করুন।"); setTab("mine"); }} flash={flash} />}
      {tab === "mine" && <MyStores onSelect={setSelected} flash={flash} reload={load} goAdd={() => setTab("add")} />}
      {tab === "more" && <More flash={flash} />}

      {selected && <ShopSheet store={selected} onClose={() => setSelected(null)} />}

      <nav className="tabbar">
        <div className="tabbar-inner">
          <button className={`tab ${tab === "map" ? "active" : ""}`} onClick={() => setTab("map")}><span className="ic">🗺️</span>মানচিত্র</button>
          <button className={`tab ${tab === "shops" ? "active" : ""}`} onClick={() => setTab("shops")}><span className="ic">🏪</span>দোকান</button>
          <button className={`tab tab-add ${tab === "add" ? "active" : ""}`} onClick={() => setTab("add")}><span className="ic">＋</span>যোগ করুন</button>
          <button className={`tab ${tab === "mine" ? "active" : ""}`} onClick={() => setTab("mine")}><span className="ic">👤</span>আমার দোকান</button>
          <button className={`tab ${tab === "more" ? "active" : ""}`} onClick={() => setTab("more")}><span className="ic">•••</span>আরও</button>
        </div>
      </nav>
    </div>
  );
}

function StoreList({ stores, loading, onSelect }: { stores: Store[]; loading: boolean; onSelect: (s: Store) => void }) {
  if (loading) return <div className="empty">দোকান লোড হচ্ছে…</div>;
  if (!stores.length) return <div className="empty">কোনো দোকান পাওয়া যায়নি।<br />অন্য শব্দ দিয়ে খুঁজে দেখুন, অথবা নিজের দোকান যোগ করুন!</div>;
  return (
    <div style={{ display: "grid", gap: 10 }}>
      {stores.map((s) => (
        <div key={s.id} className="store-card" onClick={() => onSelect(s)}>
          <div className="avatar" style={{ background: `linear-gradient(135deg, ${s.color}, ${s.color}88)` }}>{s.name.trim()[0]}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 800, fontSize: 15, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {s.name} {s.verified && <span style={{ color: "#007AFF" }}>✔</span>}
            </div>
            <div style={{ color: "#8E8E93", fontSize: 12.5, fontWeight: 600 }}>
              {s.area}, {s.district} · {CAT_BN[s.category] || s.category} · {bn(s.product_count)}টি পণ্য
            </div>
            <div style={{ display: "flex", gap: 5, marginTop: 6, flexWrap: "wrap" }}>
              <span className="pill pill-gold">★ {bn(s.rating || "—")}</span>
              <span className={`pill ${isOpenNow() ? "pill-green" : "pill-red"}`}>{isOpenNow() ? "খোলা" : "বন্ধ"}</span>
              <span className="pill pill-gray">{TYPE_BN[s.type]}</span>
              {s.featured && <span className="pill pill-gold">⭐ Featured</span>}
              {s.is_demo && <span className="pill pill-gray">ডেমো</span>}
            </div>
          </div>
          <div style={{ color: "#C7C7CC", fontSize: 18, alignSelf: "center" }}>›</div>
        </div>
      ))}
    </div>
  );
}

function AddStore({ onDone, flash }: { onDone: (s: Store) => void; flash: (ok: boolean, t: string) => void }) {
  const [f, setF] = useState({ name: "", type: "facebook", category: "Fashion", district: "ঢাকা", area: "", whatsapp: "", facebook: "", description: "", hours: "সকাল ৯টা – রাত ১০টা", delivery_area: "সারাদেশ", delivery_charge: "60", lat: 0, lng: 0, website: "" });
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF({ ...f, [k]: v });

  async function submit() {
    setBusy(true);
    const r = await fetch("/api/stores", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-owner-token": ownerToken() },
      body: JSON.stringify(f),
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) onDone(d.store);
    else flash(false, d.error || "দোকান যোগ করা যায়নি, আবার চেষ্টা করুন।");
  }

  return (
    <div className="pad">
      <h1 className="large-title">দোকান যোগ করুন</h1>
      <p className="subtitle">Free! আসল দোকান, ফেসবুক দোকান বা ভার্চুয়াল — সবাই map-এ থাকতে পারবেন।</p>

      <div className="field"><label>দোকানের নাম *</label>
        <input placeholder="যেমন: রহিম ফ্যাশন হাউস" value={f.name} onChange={(e) => set("name", e.target.value)} /></div>

      <div className="field"><label>দোকানের ধরন *</label>
        <div className="seg">
          <button className={f.type === "real" ? "active" : ""} onClick={() => set("type", "real")}>আসল দোকান</button>
          <button className={f.type === "facebook" ? "active" : ""} onClick={() => set("type", "facebook")}>ফেসবুক</button>
          <button className={f.type === "virtual" ? "active" : ""} onClick={() => set("type", "virtual")}>ভার্চুয়াল</button>
        </div>
        {f.type === "virtual" && <div style={{ fontSize: 13, color: "#8E8E93", marginTop: 6 }}>ভার্চুয়াল দোকানের pin শুধু আনুমানিক এলাকা দেখাবে — বাসার ঠিকানা গোপন থাকবে।</div>}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <div className="field"><label>ক্যাটাগরি *</label>
          <select value={f.category} onChange={(e) => set("category", e.target.value)}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{CAT_BN[c]}</option>)}
          </select></div>
        <div className="field"><label>জেলা *</label>
          <select value={f.district} onChange={(e) => set("district", e.target.value)}>
            {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
          </select></div>
      </div>

      <div className="field"><label>এলাকা *</label>
        <input placeholder="যেমন: মিরপুর ১০" value={f.area} onChange={(e) => set("area", e.target.value)} /></div>
      <div className="field"><label>WhatsApp নম্বর * (ক্রেতা এখানে message করবে)</label>
        <input placeholder="01XXXXXXXXX" inputMode="tel" value={f.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} /></div>
      <div className="field"><label>Facebook Page link (যদি থাকে)</label>
        <input placeholder="https://facebook.com/yourpage" value={f.facebook} onChange={(e) => set("facebook", e.target.value)} /></div>
      <div className="field"><label>দোকান সম্পর্কে</label>
        <textarea rows={3} placeholder="কী বিক্রি করেন, কেন আপনার দোকান সেরা…" value={f.description} onChange={(e) => set("description", e.target.value)} /></div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <div className="field"><label>খোলার সময়</label>
          <input value={f.hours} onChange={(e) => set("hours", e.target.value)} /></div>
        <div className="field"><label>ডেলিভারি চার্জ (টাকা)</label>
          <input inputMode="numeric" value={f.delivery_charge} onChange={(e) => set("delivery_charge", e.target.value)} /></div>
      </div>
      <div className="field"><label>ডেলিভারি এলাকা</label>
        <input placeholder="সারাদেশ / ঢাকার ভিতরে" value={f.delivery_area} onChange={(e) => set("delivery_area", e.target.value)} /></div>

      <div className="field"><label>Map-এ click করে দোকানের জায়গায় pin বসান *</label>
        <PinPicker lat={f.lat} lng={f.lng} onPick={(lat, lng) => setF((p) => ({ ...p, lat, lng }))} />
        <div style={{ fontSize: 13, color: f.lat ? "#1E9E4A" : "#FF3B30", fontWeight: 700, marginTop: 6 }}>
          {f.lat ? "✔ Pin বসানো হয়েছে" : "এখনো pin বসানো হয়নি — map-এ আপনার এলাকায় click করুন"}
        </div>
      </div>

      <input style={{ display: "none" }} tabIndex={-1} autoComplete="off" value={f.website} onChange={(e) => set("website", e.target.value)} />
      <button className="btn btn-primary" disabled={busy} onClick={submit}>{busy ? "যোগ হচ্ছে…" : "🎉 Free দোকান যোগ করুন"}</button>
    </div>
  );
}

function MyStores({ onSelect, flash, reload, goAdd }: { onSelect: (s: Store) => void; flash: (ok: boolean, t: string) => void; reload: () => void; goAdd: () => void }) {
  const [mine, setMine] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<number | null>(null);
  const [prod, setProd] = useState({ name: "", price: "", old_price: "", description: "", image_url: "", stock: "in", website: "" });

  async function loadMine() {
    const r = await fetch("/api/stores?mine=1", { headers: { "x-owner-token": ownerToken() } });
    const d = await r.json();
    setMine(d.stores || []); setLoading(false);
  }
  useEffect(() => { loadMine(); }, []);

  async function addProduct(storeId: number) {
    const r = await fetch("/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-owner-token": ownerToken() },
      body: JSON.stringify({ ...prod, store_id: storeId }),
    });
    const d = await r.json().catch(() => ({}));
    if (r.ok) { flash(true, "✔ পণ্য যোগ হয়েছে!"); setProd({ name: "", price: "", old_price: "", description: "", image_url: "", stock: "in", website: "" }); loadMine(); reload(); }
    else flash(false, d.error || "পণ্য যোগ করা যায়নি।");
  }

  async function deleteStore(s: Store) {
    if (!confirm(`"${s.name}" দোকানটি মুছে ফেলবেন? সব পণ্যও মুছে যাবে।`)) return;
    const r = await fetch(`/api/stores/${s.id}`, { method: "DELETE", headers: { "x-owner-token": ownerToken() } });
    if (r.ok) { flash(true, "দোকান মুছে ফেলা হয়েছে।"); loadMine(); reload(); }
    else flash(false, "মুছতে সমস্যা হয়েছে।");
  }

  return (
    <div className="pad">
      <h1 className="large-title">আমার দোকান</h1>
      <p className="subtitle">এই phone/browser থেকে যোগ করা দোকান এখানে manage করুন।</p>
      {loading ? <div className="empty">লোড হচ্ছে…</div> :
        mine.length === 0 ? (
          <div className="empty">
            <div style={{ fontSize: 40 }}>🏪</div>
            এখনো কোনো দোকান যোগ করেননি।<br /><br />
            <button className="btn btn-primary" style={{ maxWidth: 240 }} onClick={goAdd}>Free দোকান যোগ করুন</button>
          </div>
        ) : (
          <div style={{ display: "grid", gap: 11 }}>
            {mine.map((s) => (
              <div key={s.id} className="card">
                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <div className="avatar" style={{ background: `linear-gradient(135deg, ${s.color}, ${s.color}88)` }}>{s.name.trim()[0]}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b>{s.name}</b>
                    <div style={{ color: "#8E8E93", fontSize: 12.5, fontWeight: 600 }}>{s.area}, {s.district} · {bn(s.product_count)}টি পণ্য · ★ {bn(s.rating || "—")}</div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 7, marginTop: 12 }}>
                  <button className="btn btn-soft" style={{ padding: "8px 10px", fontSize: 12.5, minHeight: 36 }} onClick={() => onSelect(s)}>দোকান দেখুন</button>
                  <button className="btn btn-primary" style={{ padding: "8px 10px", fontSize: 12.5, minHeight: 36 }} onClick={() => setOpenId(openId === s.id ? null : s.id)}>＋ পণ্য যোগ</button>
                  <button className="btn btn-danger" style={{ padding: "8px 10px", fontSize: 12.5, minHeight: 36, width: 58, flex: "0 0 auto" }} onClick={() => deleteStore(s)}>মুছুন</button>
                </div>
                {openId === s.id && (
                  <div style={{ marginTop: 13 }}>
                    <div className="field"><label>পণ্যের নাম *</label>
                      <input placeholder="যেমন: প্রিমিয়াম পাঞ্জাবি" value={prod.name} onChange={(e) => setProd({ ...prod, name: e.target.value })} /></div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                      <div className="field"><label>দাম (টাকা) *</label>
                        <input inputMode="numeric" placeholder="1450" value={prod.price} onChange={(e) => setProd({ ...prod, price: e.target.value })} /></div>
                      <div className="field"><label>আগের দাম (যদি থাকে)</label>
                        <input inputMode="numeric" placeholder="1850" value={prod.old_price} onChange={(e) => setProd({ ...prod, old_price: e.target.value })} /></div>
                    </div>
                    <div className="field"><label>বিবরণ</label>
                      <input placeholder="কটন, সব সাইজ available" value={prod.description} onChange={(e) => setProd({ ...prod, description: e.target.value })} /></div>
                    <div className="field"><label>ছবির link (যদি থাকে)</label>
                      <input placeholder="https://…" value={prod.image_url} onChange={(e) => setProd({ ...prod, image_url: e.target.value })} /></div>
                    <div className="field"><label>স্টক</label>
                      <div className="seg">
                        <button className={prod.stock === "in" ? "active" : ""} onClick={() => setProd({ ...prod, stock: "in" })}>স্টকে আছে</button>
                        <button className={prod.stock === "low" ? "active" : ""} onClick={() => setProd({ ...prod, stock: "low" })}>অল্প বাকি</button>
                        <button className={prod.stock === "out" ? "active" : ""} onClick={() => setProd({ ...prod, stock: "out" })}>স্টক শেষ</button>
                      </div>
                    </div>
                    <button className="btn btn-wa" onClick={() => addProduct(s.id)}>পণ্য যোগ করুন</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
    </div>
  );
}

function More({ flash }: { flash: (ok: boolean, t: string) => void }) {
  const [adminKey, setAdminKey] = useState("");
  const [adminStores, setAdminStores] = useState<any[] | null>(null);

  async function loadAdmin() {
    const r = await fetch("/api/admin", { headers: { "x-admin-key": adminKey } });
    if (!r.ok) { flash(false, "Admin key ঠিক নয়।"); return; }
    const d = await r.json();
    setAdminStores(d.stores || []);
  }
  async function act(id: number, action: string) {
    await fetch("/api/admin", {
      method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
      body: JSON.stringify({ store_id: id, action }),
    });
    loadAdmin();
  }

  const plans = [
    { name: "Free", price: 0, features: ["Map-এ দোকানের pin", "Shop page ও পণ্য", "WhatsApp message button", "ক্রেতার রিভিউ"], hot: false },
    { name: "Featured Pin", price: 299, features: ["এলাকায় সবার উপরে দোকান", "⭐ Featured badge", "বেশি ক্রেতার চোখে পড়ুন", "Free-র সব সুবিধা"], hot: true },
    { name: "Pro Shop", price: 499, features: ["✔ Verified badge", "সবার আগে search result", "Featured Pin-এর সব সুবিধা", "Priority support"], hot: false },
  ];

  return (
    <div className="pad">
      <h1 className="large-title">আরও</h1>
      <p className="subtitle">BazarMap BD — বাংলাদেশের প্রতিটি দোকান, এক map-এ।</p>

      <h2 style={{ margin: "16px 0 10px", fontSize: 19 }}>Seller Plan</h2>
      {plans.map((p) => (
        <div key={p.name} className={`price-card ${p.hot ? "featured" : ""}`}>
          {p.hot && <span className="pill pill-gold" style={{ position: "absolute", top: 14, right: 14 }}>⭐ জনপ্রিয়</span>}
          <b style={{ fontSize: 16.5 }}>{p.name}</b>
          <div style={{ fontSize: 25, fontWeight: 800, margin: "4px 0" }}>
            {p.price === 0 ? "Free" : <>{taka(p.price)}<span style={{ fontSize: 15, color: "#8E8E93" }}>/মাস</span></>}
          </div>
          {p.features.map((f) => <div key={f} style={{ padding: "3px 0", color: "#3A3A3C", fontSize: 14 }}><span className="check">✔</span>{f}</div>)}
          {p.price > 0 && (
            <a className="btn btn-wa" style={{ display: "block", textAlign: "center", marginTop: 12 }}
               href={`https://wa.me/8801700000000?text=${encodeURIComponent(`আসসালামু আলাইকুম, BazarMap BD-তে ${p.name} plan নিতে চাই।`)}`}
               target="_blank" rel="noreferrer">WhatsApp-এ যোগাযোগ করে upgrade করুন</a>
          )}
        </div>
      ))}

      <div className="card" style={{ marginTop: 16 }}>
        <h3 style={{ marginTop: 0, fontSize: 16 }}>✔ Verified badge মানে কী?</h3>
        <p style={{ color: "#3A3A3C", margin: 0, fontSize: 14, lineHeight: 1.55 }}>Verified দোকান মানে BazarMap team দোকানটির তথ্য যাচাই করেছে। ক্রেতারা নিশ্চিন্তে কেনাকাটা করতে পারেন। কোনো দোকানে সমস্যা দেখলে shop page থেকে report করুন।</p>
      </div>

      <div className="card" style={{ marginTop: 11 }}>
        <h3 style={{ marginTop: 0, fontSize: 16 }}>Admin</h3>
        <div className="field"><input type="password" placeholder="Admin key" value={adminKey} onChange={(e) => setAdminKey(e.target.value)} /></div>
        <button className="btn btn-soft" onClick={loadAdmin}>দোকানের list দেখুন</button>
        {adminStores && (
          <div style={{ marginTop: 14, display: "grid", gap: 10 }}>
            {adminStores.map((s) => (
              <div key={s.id} style={{ borderTop: ".5px solid #E5E5EA", paddingTop: 10 }}>
                <b>{s.name}</b>
                <div style={{ color: "#8E8E93", fontSize: 12.5, fontWeight: 600 }}>
                  {s.area}, {s.district} · {bn(s.product_count)} পণ্য · {bn(s.report_count)} report {s.hidden ? "· লুকানো" : ""} {s.verified ? "· ✔" : ""} {s.featured ? "· ⭐" : ""}
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                  <button className="chip" onClick={() => act(s.id, s.hidden ? "approve" : "hide")}>{s.hidden ? "দেখান" : "লুকান"}</button>
                  <button className="chip" onClick={() => act(s.id, "verify")}>Verified</button>
                  <button className="chip" onClick={() => act(s.id, "feature")}>Featured</button>
                  <button className="chip" style={{ color: "#FF3B30" }} onClick={() => confirm("মুছে ফেলবেন?") && act(s.id, "delete")}>মুছুন</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <p style={{ textAlign: "center", color: "#AEAEB2", fontSize: 13, marginTop: 18 }}>
        BazarMap BD · Map © OpenStreetMap contributors
      </p>
    </div>
  );
}
