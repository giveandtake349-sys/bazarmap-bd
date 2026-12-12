"use client";
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import ShopSheet from "@/components/ShopSheet";
import ProductSheet from "@/components/ProductSheet";
import { ProductCard, DistrictGrid, ImageField, SkeletonCards, EmptyState, HeartBtn, VerificationFields, ShopLogo } from "@/components/Widgets";
import {
  Store, Product, Order, bn, taka, TYPE_BN, CAT_BN, CATEGORIES, DISTRICTS,
  CAT_EMOJI, DIVISIONS, districtInfo, nearbyDistricts, ownerToken, isOpenNow, isLiveNow, parseIntent, DAY_BN, ORDER_STATUS_BN, DELIVERY_METHOD_BN, savedCustomer, Customer, authHeaders, OWNER_WHATSAPP, PLAN_INFO, toAsciiDigits, cleanPhoneInput, isValidBdPhone, loadCart, saveCart, CartItem, calcDelivery, Offer, OFFER_STATUS_BN,
} from "@/lib/ui";

const MapView = dynamic(() => import("@/components/MapView"), { ssr: false });
const PinPicker = dynamic(() => import("@/components/MapView").then((m) => m.PinPicker), { ssr: false });

type Tab = "home" | "map" | "shops" | "add" | "mine" | "more";

export default function Home() {
  const [tab, setTab] = useState<Tab>("home");
  const [stores, setStores] = useState<Store[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [districtCounts, setDistrictCounts] = useState<Record<string, number>>({});
  const [districtRows, setDistrictRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Store | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("All");
  const [district, setDistrict] = useState("সব জেলা");
  const [type, setType] = useState("all");
  const [focus, setFocus] = useState<{ lat: number; lng: number; zoom?: number; key: number } | null>(null);
  const [favStores, setFavStores] = useState<Set<number>>(new Set());
  const [followed, setFollowed] = useState<Set<number>>(new Set());
  const [favProducts, setFavProducts] = useState<Set<number>>(new Set());
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  useEffect(() => {
    const sync = () => setCart(loadCart());
    sync();
    window.addEventListener("bm-cart", sync);
    return () => window.removeEventListener("bm-cart", sync);
  }, []);

  async function load() {
    try {
      const [rs, rd, rp] = await Promise.all([
        fetch("/api/stores"), fetch("/api/districts"), fetch("/api/products"),
      ]);
      const ds = await rs.json(); const dd = await rd.json(); const dp = await rp.json();
      setStores(ds.stores || []);
      setProducts(dp.products || []);
      const counts: Record<string, number> = {};
      for (const d of dd.districts || []) counts[d.name] = d.stores;
      setDistrictCounts(counts);
      setDistrictRows(dd.districts || []);
    } catch { /* keep old data */ }
    setLoading(false);
  }
  async function loadFavs() {
    try {
      const r = await fetch("/api/favorites", { headers: authHeaders() });
      const d = await r.json();
      setFavStores(new Set(d.store_ids || []));
      setFavProducts(new Set(d.product_ids || []));
    } catch { /* ignore */ }
  }
  async function loadFollows() {
    try {
      const r = await fetch("/api/follows", { headers: authHeaders() });
      const d = await r.json();
      setFollowed(new Set(d.store_ids || []));
    } catch { /* ignore */ }
  }
  useEffect(() => { load(); loadFavs(); loadFollows(); }, []);
  function needLogin(what: string) {
    flash(false, `${what} login করে করুন — Account tab থেকে ১ মিনিটে account খুলুন।`);
    setTab("more"); window.scrollTo({ top: 0 });
  }
  async function toggleFollow(id: number) {
    if (!savedCustomer()) { needLogin("দোকান follow করতে"); return; }
    setFollowed((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
    try {
      const r = await fetch("/api/follows", {
        method: "POST", headers: authHeaders(true), body: JSON.stringify({ store_id: id }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) flash(true, d.following ? "✔ দোকান follow করা হয়েছে — নতুন পণ্য আগে দেখবেন" : "Follow বাদ দেওয়া হয়েছে");
      load();
    } catch { loadFollows(); }
  }

  async function toggleFav(kind: "store" | "product", id: number) {
    if (!savedCustomer()) { needLogin("পছন্দের তালিকায় রাখতে"); return; }
    const set = kind === "store" ? setFavStores : setFavProducts;
    set((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
    try {
      await fetch("/api/favorites", {
        method: "POST",
        headers: authHeaders(true),
        body: JSON.stringify({ item_type: kind, item_id: id }),
      });
    } catch { loadFavs(); }
  }

  const [recent, setRecent] = useState<Product[]>([]);
  useEffect(() => {
    try { setRecent(JSON.parse(localStorage.getItem("bm_recent") || "[]")); } catch { /* ignore */ }
  }, []);
  function viewProduct(prod: Product) {
    setSelectedProduct(prod);
    setRecent((prev) => {
      const next = [prod, ...prev.filter((x) => x.id !== prod.id)].slice(0, 10);
      try { localStorage.setItem("bm_recent", JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }
  const [countdown, setCountdown] = useState("");
  useEffect(() => {
    const tick = () => {
      const end = new Date(); end.setHours(23, 59, 59, 999);
      const ms = Math.max(0, end.getTime() - Date.now());
      const h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000), sec = Math.floor(ms % 60000 / 1000);
      setCountdown(`${bn(String(h).padStart(2, "0"))}:${bn(String(m).padStart(2, "0"))}:${bn(String(sec).padStart(2, "0"))}`);
    };
    tick(); const t = setInterval(tick, 1000); return () => clearInterval(t);
  }, []);
  const [promoIdx, setPromoIdx] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setPromoIdx((i) => i + 1), 4000);
    return () => clearInterval(t);
  }, []);

  async function openStoreId(id: number) {
    const found = stores.find((s) => s.id === id);
    if (found) { setSelectedProduct(null); setSelected(found); return; }
    const r = await fetch(`/api/stores/${id}`);
    const d = await r.json().catch(() => ({}));
    if (d.store) { setSelectedProduct(null); setSelected(d.store); }
  }

  function pickDistrict(name: string) {
    setDistrict(name);
    const info = districtRows.find((d) => d.name === name) || districtInfo(name);
    if (info) setFocus({ lat: info.lat, lng: info.lng, zoom: 11, key: Date.now() });
    setTab("map");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const [dismissedIntent, setDismissedIntent] = useState<Set<string>>(new Set());
  useEffect(() => { setDismissedIntent(new Set()); }, [query]);
  const intent = useMemo(() => {
    const raw = parseIntent(query, districtRows, stores.map((x) => x.area));
    const off = (k: string) => dismissedIntent.has(k);
    return {
      ...raw,
      district: off("district") ? undefined : raw.district,
      area: off("area") ? undefined : raw.area,
      category: off("category") ? undefined : raw.category,
      maxPrice: off("price") ? undefined : raw.maxPrice,
      sort: off("sort") ? undefined : raw.sort,
      chips: raw.chips.filter((c) => !dismissedIntent.has(c.key)),
    };
  }, [query, districtRows, stores, dismissedIntent]);
  const intentActive = intent.chips.length > 0;

  const filtered = useMemo(() => {
    const q = (intentActive ? intent.text : query.trim()).toLowerCase();
    return stores.filter((s) =>
      (cat === "All" || s.category === cat) &&
      (!intent.category || s.category === intent.category) &&
      (district === "সব জেলা" || s.district === district) &&
      (!intent.district || s.district === intent.district) &&
      (!intent.area || s.area.toLowerCase().includes(intent.area.toLowerCase())) &&
      (type === "all" || s.type === type) &&
      (!q || `${s.name} ${s.area} ${s.district} ${s.category} ${CAT_BN[s.category] || ""} ${s.product_names}`.toLowerCase().includes(q))
    );
  }, [stores, query, cat, district, type, intent, intentActive]);

  const filteredProducts = useMemo(() => {
    const q = (intentActive ? intent.text : query.trim()).toLowerCase();
    let list = products.filter((p) =>
      (cat === "All" || p.category === cat) &&
      (!intent.category || p.category === intent.category) &&
      (district === "সব জেলা" || p.store_district === district) &&
      (!intent.district || p.store_district === intent.district) &&
      (!intent.area || (p.store_area || "").toLowerCase().includes(intent.area.toLowerCase())) &&
      (!intent.maxPrice || p.price <= intent.maxPrice) &&
      (!q || `${p.name} ${p.store_name || ""} ${p.store_area || ""} ${p.store_district || ""} ${p.brand || ""} ${p.tags || ""}`.toLowerCase().includes(q))
    );
    if (intent.sort === "price_low") list = [...list].sort((a, b) => a.price - b.price);
    else if (intent.sort === "rating") list = [...list].sort((a, b) => (b.store_rating || 0) - (a.store_rating || 0));
    else if (intent.sort === "popular") list = [...list].sort((a, b) => (b.sold_count || 0) - (a.sold_count || 0));
    return list;
  }, [products, query, cat, district, intent, intentActive]);

  const [listening, setListening] = useState(false);
  function voiceSearch() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { flash(false, "🎤 এই browser-এ voice search নেই — লিখে খুঁজুন, যেমন: মিরপুরে ১৫০০ টাকার মধ্যে পাঞ্জাবি"); return; }
    try {
      const rec = new SR();
      rec.lang = "bn-BD"; rec.interimResults = false; rec.maxAlternatives = 1;
      setListening(true);
      rec.onresult = (e: any) => {
        const text = e.results?.[0]?.[0]?.transcript || "";
        if (text) setQuery(text);
        setListening(false);
      };
      rec.onerror = () => { setListening(false); flash(false, "🎤 শোনা যায়নি — আবার বলুন বা লিখে খুঁজুন"); };
      rec.onend = () => setListening(false);
      rec.start();
    } catch { setListening(false); flash(false, "🎤 Voice search শুরু করা যায়নি"); }
  }

  const flash = (ok: boolean, text: string) => { setNotice({ ok, text }); setTimeout(() => setNotice(null), 4500); };

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 1) return null;
    return {
      districts: DISTRICTS.filter((d) => d.includes(query.trim()) ||
        (districtInfo(d)?.en.toLowerCase().includes(q))).slice(0, 3),
      stores: stores.filter((s) => s.name.toLowerCase().includes(q) || s.area.toLowerCase().includes(q)).slice(0, 3),
      products: products.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 3),
    };
  }, [query, stores, products]);

  const intentChips = intent.chips.length > 0 && (
    <div className="intent-chips" aria-label="বুঝে নেওয়া filter">
      <span style={{ fontSize: 11.5, fontWeight: 800, color: "#8E8E93", alignSelf: "center" }}>✨ বুঝেছি:</span>
      {intent.chips.map((c) => (
        <button key={c.key} className="intent-chip" title="বাদ দিন"
          onClick={() => setDismissedIntent((prev) => new Set(prev).add(c.key))}>
          {c.label} ✕
        </button>
      ))}
    </div>
  );

  const searchBox = (onMap: boolean, ai = false) => (
    <div style={{ position: "relative" }}>
      {ai ? (
        <div className="ai-search">
          <div className="ai-search-title">✨ কি খুঁজছো, বলো</div>
          <div className="ai-search-sub">"মিরপুরে ১৫০০ টাকার মধ্যে পাঞ্জাবি" — এভাবে লিখলেই হবে</div>
          <div className="ai-search-row">
            <div className="searchbar">
              <span>🔍</span>
              <input placeholder="দোকান, পণ্য বা এলাকা বলুন…" value={query} onChange={(e) => setQuery(e.target.value)} />
              {query && <button onClick={() => setQuery("")} aria-label="মুছুন"
                style={{ border: 0, background: "#E5E5EA", borderRadius: "50%", width: 22, height: 22, fontWeight: 800 }}>✕</button>}
            </div>
            <button className={`mic-btn ${listening ? "listening" : ""}`} onClick={voiceSearch}
              aria-label="Voice search">🎤</button>
          </div>
          {intentChips}
        </div>
      ) : (
        <>
          <div className="searchbar" style={onMap ? undefined : { boxShadow: "0 1px 3px rgba(0,0,0,.06)" }}>
            <span>🔍</span>
            <input placeholder="দোকান, পণ্য, এলাকা বা জেলা খুঁজুন…" value={query} onChange={(e) => setQuery(e.target.value)} />
            {query && <button onClick={() => setQuery("")} aria-label="মুছুন"
              style={{ border: 0, background: "#E5E5EA", borderRadius: "50%", width: 22, height: 22, fontWeight: 800 }}>✕</button>}
          </div>
          {intentChips}
        </>
      )}
      {suggestions && (suggestions.districts.length + suggestions.stores.length + suggestions.products.length > 0) && (
        <div className="suggest-box">
          {suggestions.districts.map((d) => (
            <button key={d} className="suggest-row" onClick={() => { setQuery(""); pickDistrict(d); }}>
              <span>📍</span><span style={{ flex: 1, textAlign: "left" }}><b>{d} জেলা</b>
                <span className="suggest-sub"> · {bn(districtCounts[d] || 0)}টি দোকান</span></span><span>›</span>
            </button>
          ))}
          {suggestions.stores.map((s) => (
            <button key={s.id} className="suggest-row" onClick={() => { setQuery(""); setSelected(s); }}>
              <ShopLogo name={s.name} logo={s.logo_url} color={s.color} size={30} />
              <span style={{ flex: 1, textAlign: "left" }}><b>{s.name}</b>
                <span className="suggest-sub"> · {s.area}, {s.district}</span></span><span>›</span>
            </button>
          ))}
          {suggestions.products.map((p) => (
            <button key={p.id} className="suggest-row" onClick={() => { setQuery(""); setSelectedProduct(p); }}>
              <span>🛍️</span><span style={{ flex: 1, textAlign: "left" }}><b>{p.name}</b>
                <span className="suggest-sub"> · {taka(p.price)} · {p.store_district}</span></span><span>›</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const catChips = (
    <div className="chips">
      {["All", ...CATEGORIES].map((c) => (
        <button key={c} className={`chip ${cat === c ? "active" : ""}`} onClick={() => setCat(c)}>
          {c === "All" ? "সব" : CAT_BN[c]}
        </button>
      ))}
    </div>
  );

  const nearby = district !== "সব জেলা" && filtered.length === 0
    ? nearbyDistricts(district, 6).filter((d) => (districtCounts[d.name] || 0) > 0).slice(0, 4)
    : [];

  const emptyDistrict = district !== "সব জেলা" && !loading && filtered.length === 0 ? (
    <EmptyState icon="📍" title={`${district} জেলায় এখনো দোকান নেই`}
      sub="আপনার দোকানই হতে পারে এই জেলার প্রথম দোকান!"
      action={<>
        <button className="btn btn-primary" style={{ maxWidth: 250, margin: "0 auto" }} onClick={() => setTab("add")}>
          Free দোকান যোগ করুন
        </button>
        {nearby.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: "#636366", marginBottom: 7 }}>কাছের জেলার দোকান দেখুন</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center" }}>
              {nearby.map((d) => (
                <button key={d.name} className="chip" onClick={() => pickDistrict(d.name)}>
                  {d.name} · {bn(districtCounts[d.name] || 0)}টি
                </button>
              ))}
            </div>
          </div>
        )}
      </>} />
  ) : null;

  const compareGroups = useMemo(() => {
    if (!query.trim()) return [];
    const toks = (x: Product) => new Set(`${x.name} ${x.tags || ""}`.toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").split(/\s+/).filter((t) => t.length >= 2 && !/^\d+$/.test(t)));
    const used = new Set<number>(); const groups: Product[][] = [];
    for (const x of filteredProducts) {
      if (used.has(x.id)) continue;
      const group = filteredProducts.filter((y) => y.category === x.category &&
        [...toks(x)].some((t) => toks(y).has(t)));
      const shops = new Set(group.map((y) => y.store_id));
      if (group.length > 1 && shops.size > 1) {
        group.forEach((y) => used.add(y.id));
        groups.push([...group].sort((a, b) => a.price - b.price));
      }
    }
    return groups.slice(0, 4);
  }, [filteredProducts, query]);

  const productSection = (title: string) => filteredProducts.length > 0 && (
    <>
      {compareGroups.length > 0 && (<>
        <h2 className="section-title" style={{ fontSize: 17 }}>⚖️ দাম তুলনা</h2>
        <div style={{ display: "grid", gap: 8 }}>
          {compareGroups.map((g) => (
            <button key={g[0].id} className="card" onClick={() => viewProduct(g[0])}
              style={{ textAlign: "left", border: 0, cursor: "pointer", padding: 12, display: "flex", gap: 10, alignItems: "center" }}>
              <span style={{ fontSize: 26 }}>{CAT_EMOJI[g[0].category] || "🛍️"}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <b style={{ fontSize: 14 }}>{g[0].name}</b>
                <span style={{ display: "block", color: "#636366", fontSize: 12.5, fontWeight: 600, marginTop: 2 }}>
                  {bn(new Set(g.map((y) => y.store_id)).size)} দোকানে আছে · সবচেয়ে কম {(g[0].store_name || "").replace(" (ডেমো)", "")}-এ
                </span>
              </span>
              <span style={{ textAlign: "right" }}>
                <b style={{ color: "#1E9E4A", fontSize: 15 }}>{taka(g[0].price)} থেকে শুরু</b>
                <span style={{ display: "block", color: "#007AFF", fontSize: 12, fontWeight: 800 }}>তুলনা দেখুন ›</span>
              </span>
            </button>
          ))}
        </div>
      </>)}
      <h2 className="section-title" style={{ fontSize: 17 }}>{title}</h2>
      <div className="prod-grid">
        {filteredProducts.slice(0, 8).map((p) => (
          <ProductCard key={p.id} p={p} onTap={setSelectedProduct}
            fav={favProducts.has(p.id)} onFav={(y) => toggleFav("product", y.id)} />
        ))}
      </div>
    </>
  );

  const offers = [...products]
    .filter((x) => x.old_price && x.old_price > x.price)
    .sort((a, b) => ((b.old_price! - b.price) / b.old_price!) - ((a.old_price! - a.price) / a.old_price!));
  const homeOffers = offers.length ? offers : products;
  const nearbyStores = [...stores].sort((a, b) =>
    Number(b.district === district) - Number(a.district === district) ||
    Number(b.featured) - Number(a.featured) || (b.rating || 0) - (a.rating || 0));
  const favCats = new Set(products.filter((x) => favProducts.has(x.id)).map((x) => x.category));
  const recentCats = new Set(recent.map((x) => x.category));
  const recommended = products.filter((x) =>
    (favCats.has(x.category) || recentCats.has(x.category)) && !recent.some((r) => r.id === x.id)).slice(0, 6);
  const promos = [
    ...stores.filter((x) => x.featured).slice(0, 3).map((x) => ({
      title: `⭐ ${x.name}`, sub: `${x.area}, ${x.district} · ★ ${bn(x.rating || "—")}`, store: x as Store | null })),
    { title: "🚚 সারা দেশে COD ডেলিভারি", sub: "পণ্য হাতে পেয়ে টাকা দিন · ৬৪ জেলা", store: null },
    { title: "🏪 Free দোকান খুলুন", sub: "Facebook Page 500+ follower বা Trade License", store: null },
  ];
  const promo = promos[promoIdx % promos.length];
  const liveStores = stores.filter((x) => isLiveNow(x));
  const openStores = stores.filter((x) => isOpenNow(x) && !isLiveNow(x))
    .sort((a, b) => Number(b.district === district) - Number(a.district === district) || (b.rating || 0) - (a.rating || 0));
  const followedStores = stores.filter((x) => followed.has(x.id));
  const followedProducts = products.filter((x) => followed.has(x.store_id))
    .sort((a, b) => b.id - a.id).slice(0, 6);
  const followedCats = new Set(products.filter((x) => followed.has(x.store_id)).map((x) => x.category));
  const forYou = products.filter((x) =>
    (favCats.has(x.category) || recentCats.has(x.category) || followedCats.has(x.category)) &&
    !recent.some((r) => r.id === x.id)).slice(0, 6);

  return (
    <div className="app">
      {tab === "home" && (
        <div className="pad" style={{ paddingTop: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
              <span className="avatar" style={{ width: 38, height: 38, borderRadius: 12, background: "#111", fontSize: 18 }}>🗺️</span>
              <div>
                <div style={{ fontWeight: 800, fontSize: 18, lineHeight: 1.1 }}>BazarMap BD</div>
                <div style={{ color: "#8E8E93", fontSize: 11.5, fontWeight: 600 }}>৬৪ জেলার বাজার এক জায়গায়</div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <button className="close-btn" aria-label="Refresh" onClick={() => { setLoading(true); load(); flash(true, "↻ নতুন তথ্য এসেছে"); }}>↻</button>
              <select value={district} onChange={(e) => setDistrict(e.target.value)}
                style={{ border: 0, background: "#fff", borderRadius: 999, padding: "8px 10px", fontWeight: 700, fontSize: 12.5, boxShadow: "0 1px 3px rgba(0,0,0,.07)", maxWidth: 128 }}>
                <option>সব জেলা</option>
                {districtRows.map((d) => <option key={d.name} value={d.name}>📍 {d.name}</option>)}
              </select>
            </div>
          </div>
          <div style={{ height: 11 }} />
          {searchBox(false, true)}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 9 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: "#8E8E93" }}>🔥 Trending:</span>
            {["মিরপুরে ১৫০০ টাকার মধ্যে পাঞ্জাবি", "সস্তা মাছ", "ঢাকা", "মোবাইল"].map((t) => (
              <button key={t} className="chip" style={{ padding: "5px 10px", fontSize: 12 }}
                onClick={() => setQuery(t)}>{t}</button>
            ))}
          </div>
          {notice && <div className={`notice ${notice.ok ? "notice-ok" : "notice-err"}`} style={{ marginTop: 11 }}>{notice.text}</div>}

          <button className="promo-banner" onClick={() => promo.store ? setSelected(promo.store) : setTab("add")}>
            <span style={{ flex: 1, textAlign: "left" }}>
              <span style={{ display: "block", fontWeight: 800, fontSize: 16 }}>{promo.title}</span>
              <span style={{ display: "block", opacity: .85, fontSize: 12.5, fontWeight: 600, marginTop: 2 }}>{promo.sub}</span>
            </span>
            <span style={{ fontSize: 20 }}>›</span>
          </button>
          <div style={{ display: "flex", gap: 5, justifyContent: "center", marginTop: 7 }}>
            {promos.map((_, i) => (
              <button key={i} aria-label={`Promo ${i + 1}`} onClick={() => setPromoIdx(i)}
                style={{ width: i === promoIdx % promos.length ? 16 : 6, height: 6, borderRadius: 99, border: 0,
                  background: i === promoIdx % promos.length ? "#007AFF" : "#D1D1D6", padding: 0 }} />
            ))}
          </div>

          <div className="map-card">
            <MapView stores={filtered} selected={selected?.id ?? null} onSelect={setSelected} height="185px" focus={focus} compact />
            <button className="map-big-btn" onClick={() => setTab("map")}>🗺️ বড় Map দেখুন</button>
          </div>

          <div className="cat-row">
            {CATEGORIES.map((c) => (
              <button key={c} className="cat-icon" onClick={() => { setCat(c); setTab("shops"); window.scrollTo({ top: 0 }); }}>
                <span className="cat-icon-circle">{CAT_EMOJI[c]}</span>
                <span>{CAT_BN[c]}</span>
              </button>
            ))}
          </div>

          {(() => {
            const tokens = (x: Product) => new Set(`${x.name} ${x.tags || ""}`.toLowerCase()
              .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").split(/\s+/).filter((t) => t.length >= 2));
            const comparePicks = products.filter((x) => products.some((y) =>
              y.id !== x.id && y.store_id !== x.store_id && y.category === x.category &&
              [...tokens(x)].some((t) => tokens(y).has(t) && !/^\d+$/.test(t)))).slice(0, 6);
            const damadamPicks = products.filter((x) =>
              x.damadam_enabled !== false && x.store_damadam_enabled !== false && x.stock !== "out").slice(0, 6);
            return (<>
              {comparePicks.length > 0 && (<>
                <h2 className="section-title" style={{ fontSize: 17 }}>⚖️ দাম তুলনা করে কিনুন</h2>
                <p className="subtitle" style={{ marginTop: -5 }}>একই পণ্য কাছের দোকানগুলোতে কত — ডেলিভারিসহ মোট দামে তুলনা করুন, সবচেয়ে কমটা বেছে নিন।</p>
                <div className="h-row">
                  {comparePicks.map((x) => (
                    <div key={x.id} style={{ flex: "0 0 44%" }}>
                      <ProductCard p={x} onTap={viewProduct} fav={favProducts.has(x.id)}
                        onFav={(y) => toggleFav("product", y.id)} />
                    </div>
                  ))}
                </div>
              </>)}
              {damadamPicks.length > 0 && (<>
                <h2 className="section-title" style={{ fontSize: 17 }}>🤝 দামাদামি করে কিনুন</h2>
                <p className="subtitle" style={{ marginTop: -5 }}>পছন্দের দাম প্রস্তাব করুন — দোকান মেনে নিলে সেই দামেই অর্ডার হবে। "Inbox-এ দাম" আর নয়, সব দাম সবার সামনে।</p>
                <div className="h-row">
                  {damadamPicks.map((x) => (
                    <div key={x.id} style={{ flex: "0 0 44%" }}>
                      <ProductCard p={x} onTap={viewProduct} fav={favProducts.has(x.id)}
                        onFav={(y) => toggleFav("product", y.id)} />
                    </div>
                  ))}
                </div>
              </>)}
            </>);
          })()}

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 className="section-title" style={{ fontSize: 17 }}>⚡ Flash Sale</h2>
            <span className="pill pill-red">⏰ শেষ হতে {countdown}</span>
          </div>
          {loading ? <SkeletonCards n={2} /> : homeOffers.length ? (
            <div className="h-row">
              {homeOffers.slice(0, 8).map((x) => (
                <div key={x.id} style={{ flex: "0 0 44%" }}>
                  <ProductCard p={x} onTap={viewProduct} fav={favProducts.has(x.id)}
                    onFav={(y) => toggleFav("product", y.id)} />
                </div>
              ))}
            </div>
          ) : <EmptyState icon="🔥" title="আজকের অফার শীঘ্রই আসছে" sub="নতুন দোকান যোগ হলেই অফার এখানে দেখাবে।" />}

          <h2 className="section-title" style={{ fontSize: 17 }}>🔥 আজকের অফার</h2>
          {loading ? <SkeletonCards n={2} /> : (
            <div className="prod-grid">
              {homeOffers.slice(0, 6).map((x) => (
                <ProductCard key={x.id} p={x} onTap={viewProduct} fav={favProducts.has(x.id)}
                  onFav={(y) => toggleFav("product", y.id)} />
              ))}
            </div>
          )}

          {recent.length > 0 && (
            <>
              <h2 className="section-title" style={{ fontSize: 17 }}>👀 সম্প্রতি দেখেছেন</h2>
              <div className="h-row">
                {recent.map((x) => (
                  <div key={x.id} style={{ flex: "0 0 44%" }}>
                    <ProductCard p={x} onTap={viewProduct} fav={favProducts.has(x.id)}
                      onFav={(y) => toggleFav("product", y.id)} />
                  </div>
                ))}
              </div>
            </>
          )}
          {forYou.length > 0 && (
            <>
              <h2 className="section-title" style={{ fontSize: 17 }}>💡 আপনার জন্য সাজেশন</h2>
              <div className="prod-grid">
                {forYou.map((x) => (
                  <ProductCard key={x.id} p={x} onTap={viewProduct} fav={favProducts.has(x.id)}
                    onFav={(y) => toggleFav("product", y.id)} />
                ))}
              </div>
            </>
          )}

          {liveStores.length > 0 && (
            <>
              <h2 className="section-title" style={{ fontSize: 17 }}>
                <span className="live-dot">●</span> LIVE দোকান
              </h2>
              <StoreList stores={liveStores} loading={false} onSelect={setSelected}
                favIds={favStores} onFav={(id) => toggleFav("store", id)} />
            </>
          )}
          {followedStores.length > 0 && (
            <>
              <h2 className="section-title" style={{ fontSize: 17 }}>👥 Follow করা দোকান</h2>
              <StoreList stores={followedStores} loading={false} onSelect={setSelected}
                favIds={favStores} onFav={(id) => toggleFav("store", id)} />
              {followedProducts.length > 0 && (
                <>
                  <h3 style={{ fontSize: 14.5, margin: "14px 0 9px" }}>🆕 Follow করা দোকানের নতুন পণ্য</h3>
                  <div className="prod-grid">
                    {followedProducts.map((x) => (
                      <ProductCard key={x.id} p={x} onTap={viewProduct} fav={favProducts.has(x.id)}
                        onFav={(y) => toggleFav("product", y.id)} />
                    ))}
                  </div>
                </>
              )}
            </>
          )}
          {openStores.length > 0 && (
            <>
              <h2 className="section-title" style={{ fontSize: 17 }}>🟢 এখন খোলা দোকান</h2>
              <StoreList stores={openStores.slice(0, 5)} loading={false} onSelect={setSelected}
                favIds={favStores} onFav={(id) => toggleFav("store", id)} />
            </>
          )}

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 className="section-title" style={{ fontSize: 17 }}>🏪 কাছের দোকান</h2>
            <button className="link-btn" onClick={() => setTab("shops")}>সব দোকান ›</button>
          </div>
          <StoreList stores={nearbyStores.slice(0, 6)} loading={loading} onSelect={setSelected}
            favIds={favStores} onFav={(id) => toggleFav("store", id)} />
        </div>
      )}
      {tab === "map" && (
        <div>
          <div style={{ position: "relative" }}>
            <MapView stores={filtered} selected={selected?.id ?? null} onSelect={setSelected} height="50dvh" focus={focus} />
            <div style={{ position: "absolute", top: 10, left: 10, right: 10, zIndex: 600 }}>
              {searchBox(true)}
              <div style={{ marginTop: 6 }}>{catChips}</div>
            </div>
            {district !== "সব জেলা" && (
              <button className="map-district-pill" onClick={() => { setDistrict("সব জেলা"); setFocus({ lat: 23.85, lng: 90.35, zoom: 7, key: Date.now() }); }}>
                📍 {district} জেলা ✕
              </button>
            )}
          </div>
          <div className="pad" style={{ paddingTop: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <h1 className="large-title" style={{ fontSize: 24 }}>BazarMap BD</h1>
              <span className="pill pill-green">● {bn(filtered.length)}টি দোকান</span>
            </div>
            <p className="subtitle">৬৪ জেলার দোকান এক map-এ। দোকানের নামে tap করলেই সরাসরি ওই দোকানের product page খুলবে।</p>
            {notice && <div className={`notice ${notice.ok ? "notice-ok" : "notice-err"}`}>{notice.text}</div>}
            {emptyDistrict || (
              <StoreList stores={filtered} loading={loading} onSelect={setSelected}
                favIds={favStores} onFav={(id) => toggleFav("store", id)} />
            )}
            {productSection(cat === "All" ? "জনপ্রিয় পণ্য" : `${CAT_BN[cat]} পণ্য`)}
            <h2 className="section-title" style={{ fontSize: 17 }}>৬৪ জেলা ঘুরে দেখুন</h2>
            <p className="subtitle" style={{ marginTop: -4 }}>জেলায় click করলেই map সেখানে যাবে আর ওই জেলার দোকান দেখাবে।</p>
            <DistrictGrid counts={districtCounts} selected={district} onPick={pickDistrict} rows={districtRows} />
          </div>
        </div>
      )}

      {tab === "shops" && (
        <div className="pad">
          <h1 className="large-title">দোকানসমূহ</h1>
          <p className="subtitle">সারা বাংলাদেশের ৬৪ জেলার দোকান এক জায়গায়</p>
          {searchBox(false)}
          <div style={{ height: 8 }} />
          {catChips}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 }}>
            <div className="field" style={{ margin: 0 }}>
              <select value={district} onChange={(e) => setDistrict(e.target.value)}>
                <option>সব জেলা</option>
                {(districtRows.length ? [...new Set(districtRows.map((r) => r.division))] : DIVISIONS.map((d) => d.name)).map((divName) => (
                  <optgroup key={divName} label={`${divName} বিভাগ`}>
                    {(districtRows.length
                      ? districtRows.filter((r) => r.division === divName)
                      : DIVISIONS.find((d) => d.name === divName)!.districts.map((d) => ({ ...d, stores: districtCounts[d.name] || 0 }))
                    ).map((d: any) => (
                      <option key={d.name} value={d.name}>{d.name} ({bn(d.stores ?? districtCounts[d.name] ?? 0)})</option>
                    ))}
                  </optgroup>
                ))}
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
          {district !== "সব জেলা" && (
            <button className="chip" style={{ marginBottom: 10 }} onClick={() => pickDistrict(district)}>
              🗺️ {district} জেলা map-এ দেখুন
            </button>
          )}
          {emptyDistrict || (
            <StoreList stores={filtered} loading={loading} onSelect={setSelected}
              favIds={favStores} onFav={(id) => toggleFav("store", id)} />
          )}
          {productSection(cat === "All" ? "সব পণ্য" : `${CAT_BN[cat]} পণ্য`)}
        </div>
      )}

      {tab === "add" && <AddStore goAccount={() => setTab("more")} onDone={() => { load(); flash(true, "🎉 দোকান জমা হয়েছে! Verification approve হলেই map-এ live হবে। ততক্ষণে পণ্য যোগ করে রাখুন।"); setTab("mine"); }} flash={flash} />}
      {tab === "mine" && <MyStores onSelect={setSelected} flash={flash} reload={load} goAdd={() => setTab("add")} goAccount={() => setTab("more")} />}
      {tab === "more" && (
        <More flash={flash} favStores={favStores} favProducts={favProducts}
          onToggleFav={toggleFav} onSelectStore={setSelected} onSelectProduct={viewProduct}
          pickDistrict={pickDistrict} districtCounts={districtCounts} districtRows={districtRows}
          goAdd={() => setTab("add")} goGuest={() => setTab("home")} goMine={() => setTab("mine")} />
      )}

      {selected && (
        <ShopSheet store={selected} onClose={() => setSelected(null)}
          onOpenProduct={viewProduct}
          onOpenStore={(s) => setSelected(s)}
          favStoreIds={favStores} favProductIds={favProducts} onToggleFav={toggleFav}
          followedIds={followed} onToggleFollow={toggleFollow} flash={flash} />
      )}
      {selectedProduct && (
        <ProductSheet product={selectedProduct} onClose={() => setSelectedProduct(null)}
          onOpenStoreId={openStoreId} onOpenProduct={viewProduct}
          favIds={favProducts} onToggleFav={toggleFav} flash={flash}
          onCategory={(c) => { setCat(c); setSelectedProduct(null); setTab("shops"); window.scrollTo({ top: 0 }); }}
          onCart={() => setCartOpen(true)} />
      )}

      {cart.length > 0 && !cartOpen && (
        <button className="cart-fab" onClick={() => setCartOpen(true)}>
          🛒 Cart<span className="cart-badge">{bn(cart.reduce((a, i) => a + i.qty, 0))}</span>
        </button>
      )}
      {cartOpen && (
        <CartDrawer cart={cart} setCart={(items) => { saveCart(items); setCart(items); }}
          onClose={() => setCartOpen(false)} flash={flash}
          onOpenProduct={(prod) => { setCartOpen(false); setSelectedProduct(prod); }} />
      )}

      <nav className="tabbar">
        <div className="tabbar-inner">
          <button className={`tab ${tab === "home" ? "active" : ""}`} onClick={() => setTab("home")}><span className="ic">🏠</span>Home</button>
          <button className={`tab ${tab === "map" ? "active" : ""}`} onClick={() => setTab("map")}><span className="ic">🗺️</span>Map</button>
          <button className={`tab tab-add ${tab === "add" ? "active" : ""}`} onClick={() => setTab("add")}><span className="ic">＋</span>যোগ করুন</button>
          <button className="tab" onClick={() => setCartOpen(true)}>
            <span className="ic" style={{ position: "relative" }}>🛒
              {cart.length > 0 && <span className="tab-badge">{bn(cart.reduce((a, i) => a + i.qty, 0))}</span>}
            </span>Cart
          </button>
          <button className={`tab ${tab === "more" || tab === "mine" ? "active" : ""}`} onClick={() => setTab("more")}><span className="ic">👤</span>Account</button>
        </div>
      </nav>
    </div>
  );
}

function StoreList({ stores, loading, onSelect, favIds, onFav }: {
  stores: Store[]; loading: boolean; onSelect: (s: Store) => void;
  favIds: Set<number>; onFav: (id: number) => void;
}) {
  if (loading) return <SkeletonCards n={3} />;
  if (!stores.length) return (
    <EmptyState icon="🔍" title="কোনো দোকান পাওয়া যায়নি"
      sub="অন্য শব্দ দিয়ে খুঁজে দেখুন, অথবা নিজের দোকান যোগ করুন!" />
  );
  return (
    <div style={{ display: "grid", gap: 10 }}>
      {stores.map((s) => (
        <div key={s.id} className="store-card" onClick={() => onSelect(s)}>
          <ShopLogo name={s.name} logo={s.logo_url} color={s.color} size={50} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 800, fontSize: 15, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {s.name} {s.verified && <span style={{ color: "#007AFF" }}>✔</span>}
            </div>
            <div style={{ color: "#8E8E93", fontSize: 12.5, fontWeight: 600 }}>
              {s.area}, {s.district} · {CAT_BN[s.category] || s.category} · {bn(s.product_count)}টি পণ্য
            </div>
            <div style={{ display: "flex", gap: 5, marginTop: 6, flexWrap: "wrap" }}>
              <span className="pill pill-gold">★ {bn(s.rating || "—")}</span>
              {isLiveNow(s)
                ? <span className="pill pill-red">● LIVE</span>
                : <span className={`pill ${isOpenNow(s) ? "pill-green" : "pill-red"}`}>{isOpenNow(s) ? "● খোলা" : "● বন্ধ"}</span>}
              {(s.follower_count || 0) > 0 && <span className="pill pill-gray">👥 {bn(s.follower_count || 0)}</span>}
              <span className="pill pill-gray">{TYPE_BN[s.type]}</span>
              {s.featured && <span className="pill pill-gold">⭐ Featured</span>}
              {s.is_demo && <span className="pill pill-gray">ডেমো</span>}
            </div>
          </div>
          <span style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
            <HeartBtn small active={favIds.has(s.id)} onClick={() => onFav(s.id)} />
            <span style={{ color: "#C7C7CC", fontSize: 18 }}>›</span>
          </span>
        </div>
      ))}
    </div>
  );
}

function CartDrawer({ cart, setCart, onClose, flash, onOpenProduct }: {
  cart: CartItem[]; setCart: (items: CartItem[]) => void; onClose: () => void;
  flash: (ok: boolean, t: string) => void; onOpenProduct: (p: Product) => void;
}) {
  const [form, setForm] = useState({ customer_name: "", phone: "", address: "", note: "" });
  const [district, setDistrict] = useState("ঢাকা");
  const [districtId, setDistrictId] = useState(0);
  const [method, setMethod] = useState<"courier" | "own" | "pickup">("courier");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ code: string; wa: string; store: string }[]>([]);
  useEffect(() => {
    const acc = savedCustomer();
    if (acc) {
      setForm((f) => ({ ...f, customer_name: acc.customer.name,
        phone: acc.customer.phone.replace(/^88/, ""), address: acc.customer.address || f.address }));
      if (acc.customer.district) setDistrict(acc.customer.district);
    }
  }, []);

  const groups = useMemo(() => {
    const map = new Map<number, CartItem[]>();
    for (const i of cart) map.set(i.store_id, [...(map.get(i.store_id) || []), i]);
    return [...map.entries()].map(([storeId, items]) => {
      const subtotal = items.reduce((a, i) => a + i.price * i.qty, 0);
      const first = items[0];
      const charge = calcDelivery(
        { district: first.store_district, delivery_same: first.delivery_same, delivery_other: first.delivery_other, free_above: first.free_above },
        method, district, subtotal);
      return { storeId, items, subtotal, charge, total: subtotal + charge, storeName: first.store_name };
    });
  }, [cart, method, district]);
  const grand = groups.reduce((a, g) => a + g.total, 0);

  function setQty(idx: number, qty: number) {
    const next = cart.map((i, j) => j === idx ? { ...i, qty } : i).filter((i) => i.qty > 0);
    setCart(next);
  }

  async function checkout() {
    setBusy(true);
    const results: { code: string; wa: string; store: string }[] = [];
    const remaining: CartItem[] = [];
    for (const item of cart) {
      const r = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-owner-token": ownerToken(),
          ...(savedCustomer() ? { "x-customer-token": savedCustomer()!.token } : {}) },
        body: JSON.stringify({
          product_id: item.product_id, qty: item.qty, delivery_method: method, district,
          district_id: districtId || undefined, variant_size: item.variant_size,
          variant_color: item.variant_color, offer_id: item.offer_id || undefined, ...form,
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) results.push({ code: d.order.order_code, wa: d.whatsapp_url, store: item.store_name });
      else { remaining.push(item); flash(false, d.error || `${item.name} অর্ডার করা যায়নি`); }
    }
    setBusy(false);
    setCart(remaining);
    if (results.length) {
      setDone(results);
      flash(true, `🎉 ${bn(results.length)}টি অর্ডার হয়েছে!`);
    }
  }

  return (
    <div className="sheet-wrap" style={{ zIndex: 1450 }} onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} style={{ maxHeight: "96dvh" }}>
        <div className="handle" />
        <div style={{ padding: "4px 14px 14px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>🛒 আপনার Cart</h2>
            <button className="close-btn" onClick={onClose} aria-label="বন্ধ করুন">✕</button>
          </div>
          {done.length > 0 && (
            <div className="card" style={{ textAlign: "center", marginTop: 13 }}>
              <div style={{ fontSize: 36 }}>🎉</div>
              <b>অর্ডার হয়ে গেছে!</b>
              {done.map((d) => (
                <div key={d.code} style={{ marginTop: 9 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700 }}>{d.store} · {d.code}</div>
                  <a className="btn btn-wa btn-sm" style={{ marginTop: 6 }} href={d.wa} target="_blank" rel="noreferrer">
                    💬 WhatsApp-এ নিশ্চিত করুন
                  </a>
                </div>
              ))}
            </div>
          )}
          {cart.length === 0 && done.length === 0 && (
            <EmptyState icon="🛒" title="Cart খালি" sub="পণ্যের পেজ থেকে 'Cart-এ যোগ' করুন।" />
          )}
          {groups.map((g) => (
            <div key={g.storeId} style={{ marginTop: 15 }}>
              <b style={{ fontSize: 14.5 }}>🏪 {g.storeName}</b>
              <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
                {g.items.map((item) => {
                  const idx = cart.indexOf(item);
                  return (
                    <div key={idx} className="card" style={{ padding: 10, display: "flex", gap: 10, alignItems: "center" }}>
                      <div className="prod-thumb">
                        {item.image_url ? <img src={item.image_url} alt="" /> : "🛍️"}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <b style={{ fontSize: 13.5 }}>{item.name}</b>
                        <div style={{ color: "#8E8E93", fontSize: 12, fontWeight: 600 }}>
                          {[item.variant_size, item.variant_color].filter(Boolean).join(" · ")}
                          {item.variant_size || item.variant_color ? " · " : ""}{taka(item.price)}
                          {item.offer_id && <span className="pill pill-gold" style={{ marginLeft: 5 }}>🤝 দামাদামির দাম{item.list_price ? ` (ছিল ${taka(item.list_price)})` : ""}</span>}
                        </div>
                      </div>
                      <span className="qty-stepper" style={{ gap: 9 }}>
                        <button onClick={() => setQty(idx, item.qty - 1)}>−</button>
                        <b>{bn(item.qty)}</b>
                        <button onClick={() => setQty(idx, item.qty + 1)}>＋</button>
                      </span>
                      <b style={{ fontSize: 13.5, minWidth: 58, textAlign: "right" }}>{taka(item.price * item.qty)}</b>
                    </div>
                  );
                })}
              </div>
              <div style={{ fontSize: 12.5, color: "#636366", fontWeight: 700, marginTop: 7, textAlign: "right" }}>
                ডেলিভারি {g.charge ? taka(g.charge) : "ফ্রি"} · এই দোকানের মোট {taka(g.total)}
              </div>
            </div>
          ))}
          {cart.length > 0 && (
            <div className="card" style={{ marginTop: 16 }}>
              <h3 style={{ margin: "0 0 11px", fontSize: 16 }}>Checkout</h3>
              <div className="verify-info-box" style={{ marginBottom: 12 }}>
                {savedCustomer()
                  ? <>✔ <b>{savedCustomer()!.customer.name}</b> হিসেবে login করা আছেন — অর্ডার আপনার account-এ save হবে।</>
                  : <>👤 Guest হিসেবে অর্ডার করছেন — account লাগবে না। অর্ডার শেষে <b>order code</b> পাবেন, সেটা দিয়ে tracking করা যাবে। Account থাকলে Account tab থেকে login করলে ঠিকানা auto আসবে।</>}
              </div>
              <div className="field"><label>ডেলিভারির ধরন</label>
                <div className="seg">
                  <button className={method === "courier" ? "active" : ""} onClick={() => setMethod("courier")}>🚚 কুরিয়ার</button>
                  <button className={method === "own" ? "active" : ""} onClick={() => setMethod("own")}>🛵 নিজস্ব</button>
                  <button className={method === "pickup" ? "active" : ""} onClick={() => setMethod("pickup")}>🏪 পিকআপ</button>
                </div>
              </div>
              <div className="field"><label>আপনার নাম *</label>
                <input value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} /></div>
              <div className="field"><label>মোবাইল নম্বর *</label>
                <input placeholder="01XXXXXXXXX" inputMode="tel" value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: cleanPhoneInput(e.target.value) })} /></div>
              {method !== "pickup" && (
                <>
                  <div className="field"><label>আপনার জেলা *</label>
                    <DistrictSelect value={district} onChange={(v, id) => { setDistrict(v); setDistrictId(id || 0); }} /></div>
                  <div className="field"><label>ঠিকানা *</label>
                    <textarea rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
                </>
              )}
              <div className="group" style={{ marginBottom: 12 }}>
                <div className="group-row"><span>সব দোকান মিলিয়ে COD মোট</span>
                  <b style={{ color: "#007AFF", fontSize: 16 }}>{taka(grand)}</b></div>
              </div>
              <button className="btn btn-primary" disabled={busy} onClick={checkout}>
                {busy ? "অর্ডার হচ্ছে…" : `অর্ডার করুন · ${taka(grand)}`}
              </button>
              <div style={{ fontSize: 11.5, color: "#8E8E93", fontWeight: 600, marginTop: 8, textAlign: "center" }}>
                আলাদা দোকানের পণ্য আলাদা অর্ডার হবে, প্রতিটির নিজস্ব order code থাকবে।
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DistrictSelect({ value, onChange }: {
  value: string; onChange: (v: string, id?: number, row?: any) => void;
}) {
  const [rows, setRows] = useState<any[]>([]);
  const [text, setText] = useState(value);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    fetch("/api/districts").then((r) => r.json()).then((d) => setRows(d.districts || [])).catch(() => {});
  }, []);
  useEffect(() => { setText(value); }, [value]);
  const all = rows.length ? rows
    : DIVISIONS.flatMap((d) => d.districts.map((x) => ({ ...x, division: d.name, id: undefined })));
  const q = text.trim().toLowerCase();
  const matches = (q && text !== value
    ? all.filter((r: any) => r.name.toLowerCase().includes(q) || (r.en || "").toLowerCase().includes(q) || (r.division || "").includes(text.trim()))
    : all).slice(0, 64);
  return (
    <div style={{ position: "relative" }}>
      <input value={text} placeholder="জেলা খুঁজুন (৬৪ জেলা)…"
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => { setOpen(false); setText(value); }, 150)}
        onChange={(e) => {
          setText(e.target.value); setOpen(true);
          const row = all.find((r: any) => r.name === e.target.value);
          if (row) onChange(row.name, row.id, row);
        }} />
      {open && matches.length > 0 && (
        <div className="district-menu">
          {matches.map((r: any) => (
            <button type="button" key={r.name} className={r.name === value ? "active" : ""}
              onMouseDown={(e) => { e.preventDefault(); setText(r.name); setOpen(false); onChange(r.name, r.id, r); }}>
              <span>{r.name}</span><small>{r.division} বিভাগ</small>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function AddStore({ onDone, flash, goAccount }: {
  onDone: () => void; flash: (ok: boolean, t: string) => void; goAccount: () => void;
}) {
  const account = savedCustomer();
  const DRAFT_KEY = "bm_store_draft";
  const [f, setF] = useState<any>(() => {
    const base = {
      name: "", type: "facebook", category: "Fashion", district: "ঢাকা", area: "", address: "", email: "",
      whatsapp: "", facebook: "", description: "", hours: "সকাল ৯টা – রাত ১০টা", delivery_area: "সারাদেশ",
      delivery_charge: "60", delivery_same: "60", delivery_other: "120", free_above: "1000", advance_required: false,
      open_time: "09:00", close_time: "22:00", open_days: "0,1,2,3,4,5,6", announcement: "",
      district_id: 0, verify_path: "facebook", verify_name: "", doc_type: "nid", doc_number: "", doc_photo: "",
      fb_followers: "", trade_license: "", trade_photo: "", bkash: "", agreement: false, lat: 0, lng: 0, fb_page_name: "", trade_name: "",
      website: "", logo_url: "", cover_url: "",
    };
    try {
      const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
      if (draft && typeof draft === "object") return { ...base, ...draft, website: "" };
    } catch { /* ignore */ }
    return base;
  });
  const [step, setStep] = useState(0);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [doneStore, setDoneStore] = useState<string>("");
  const [doneMismatch, setDoneMismatch] = useState(false);
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));
  const center = districtInfo(f.district);
  useEffect(() => {
    const acc = savedCustomer();
    if (acc) setF((p: any) => ({
      ...p,
      whatsapp: p.whatsapp || acc.customer.phone.replace(/^88/, ""),
      bkash: p.bkash || acc.customer.phone.replace(/^88/, ""),
      district: p.district === "ঢাকা" && acc.customer.district ? acc.customer.district : p.district,
      district_id: p.district_id || acc.customer.district_id || 0,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Draft auto-save (images excluded to keep localStorage small)
  useEffect(() => {
    try {
      const { logo_url, cover_url, doc_photo, trade_photo, ...rest } = f;
      localStorage.setItem(DRAFT_KEY, JSON.stringify(rest));
    } catch { /* ignore */ }
  }, [f]);

  const STEPS = ["দোকানের তথ্য", "ঠিকানা ও Map pin", "যোগাযোগ ও সময়", "Verification", "Payment ও Delivery", "Review ও জমা"];
  function validateStep(n: number): boolean {
    const e: Record<string, string> = {};
    if (n === 0) {
      if (f.name.trim().length < 3) e.name = "দোকানের নাম দিন (কমপক্ষে ৩ অক্ষর)";
      if (!f.category) e.category = "ক্যাটাগরি বেছে নিন";
    }
    if (n === 1) {
      if (!f.district) e.district = "জেলা বেছে নিন";
      if (f.area.trim().length < 2) e.area = "এলাকার নাম দিন — যেমন মিরপুর ১০";
      if (f.type === "real" && f.address.trim().length < 5) e.address = "আসল দোকানের পুরো ঠিকানা দিন";
    }
    if (n === 2) {
      if (!isValidBdPhone(f.whatsapp)) e.whatsapp = "সঠিক WhatsApp নম্বর দিন — যেমন 01712345678";
      if (f.facebook && !/^https:\/\/(www\.)?(facebook\.com|fb\.com)\//.test(f.facebook.trim()))
        e.facebook = "Facebook Page link ঠিকমতো দিন — https://facebook.com/yourpage";
      if (f.type === "facebook" && !f.facebook.trim()) e.facebook = "ফেসবুক দোকানের জন্য Page link লাগবে";
      if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = "Email ঠিকমতো দিন অথবা খালি রাখুন";
    }
    if (n === 3) {
      if (f.verify_path === "facebook") {
        if (!f.facebook.trim()) e.facebook = "Verification-এর জন্য Facebook Page link লাগবে (আগের step-এ দিন)";
        if (!(parseInt(toAsciiDigits(f.fb_followers)) >= 500)) e.fb_followers = "Page-এ কমপক্ষে ৫০০ followers থাকতে হবে";
        if (f.fb_page_name.trim().length < 2) e.fb_page_name = "Facebook Page-এর আসল নাম লিখুন — দোকানের নামের সাথে মিলতে হবে";
      } else {
        if (f.trade_name.trim().length < 2) e.trade_name = "Trade License-এর নাম লিখুন — দোকানের নামের সাথে মিলতে হবে";
        if (!f.trade_license.trim() && !f.trade_photo) e.trade_license = "Trade License নম্বর অথবা ছবি দিন";
      }
      if (!isValidBdPhone(f.bkash)) e.bkash = "সঠিক bKash/Nagad নম্বর দিন";
    }
    if (n === 3 && !f.agreement) e.agreement = "এগিয়ে যেতে শর্তে tick দিন";
    setErrs(e);
    return Object.keys(e).length === 0;
  }
  function next() {
    if (!validateStep(step)) { window.scrollTo({ top: 0 }); return; }
    setStep(Math.min(step + 1, 5)); window.scrollTo({ top: 0 });
  }
  async function submit() {
    for (let i = 0; i <= 5; i++) {
      if (!validateStep(i)) { setStep(i); window.scrollTo({ top: 0 }); return; }
    }
    setBusy(true);
    const payload = {
      ...f, district_id: f.district_id || undefined,
      lat: f.lat || center?.lat || 0, lng: f.lng || center?.lng || 0,
    };
    const r = await fetch("/api/stores", {
      method: "POST", headers: authHeaders(true), body: JSON.stringify(payload),
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) {
      try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
      setDoneStore(f.name); setDoneMismatch(d.store?.verification_status === "name_mismatch"); window.scrollTo({ top: 0 });
    } else flash(false, d.error || "দোকান যোগ করা যায়নি, আবার চেষ্টা করুন।");
  }

  if (!account) {
    return (
      <div className="pad">
        <div className="signup-wrap" style={{ paddingTop: 30 }}>
          <div className="signup-logo">🏪</div>
          <h2 className="signup-title">আগে account খুলুন</h2>
          <p className="signup-sub" style={{ lineHeight: 1.65 }}>
            একটাই account দিয়ে কেনাকাটা আর দোকান — দুটোই হবে। দোকান আপনার
            account-এর সাথে যুক্ত থাকবে, নতুন phone-এ login করলেও সব ফিরে পাবেন।
          </p>
          <button className="btn btn-primary" onClick={goAccount}>Account খুলুন / Login</button>
        </div>
      </div>
    );
  }
  if (doneStore) {
    return (
      <div className="pad">
        <div className="card login-gate" style={{ marginTop: 26 }}>
          <div style={{ fontSize: 44 }}>🎉</div>
          <h2 style={{ margin: "8px 0 6px", fontSize: 20 }}>{doneMismatch ? "⚠️ নাম মিলছে না" : "দোকান জমা হয়েছে!"}</h2>
          <p style={{ color: "#636366", fontSize: 13.5, lineHeight: 1.65, margin: 0 }}>
            {doneMismatch
              ? <><b>দোকানের নাম আর Facebook Page / Trade License-এর নাম এক হতে হবে।</b><br />
                  নাম না মিললে দোকান live হবে না ও পণ্য যোগ করা যাবে না। Dashboard থেকে
                  নাম ঠিক করে আবার verification জমা দিন।<br /></>
              : <><b>{doneStore}</b> এখন verification-এর অপেক্ষায় (⏳ Pending)।<br /></>}
            Admin আপনার Facebook Page / Trade License যাচাই করে approve করলেই
            দোকান map-এ live হবে আর অর্ডার আসতে শুরু করবে।<br />
            ততক্ষণে dashboard থেকে পণ্য যোগ করে রাখুন — approve হলেই সব একসাথে live হবে।
          </p>
          <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={onDone}>
            Seller Dashboard-এ যান — পণ্য যোগ করুন
          </button>
        </div>
      </div>
    );
  }
  const err = (k: string) => errs[k] ? <div className="field-error">{errs[k]}</div> : null;
  return (
    <div className="pad">
      <h1 className="large-title">দোকান খুলুন</h1>
      <p className="subtitle">Free! ধাপে ধাপে তথ্য দিন — মাঝপথে বের হলেও draft save থাকবে।</p>
      <div className="step-bar">{STEPS.map((_, i) => <span key={i} className={i <= step ? "on" : ""} />)}</div>
      <div className="step-label">ধাপ {bn(step + 1)}/{bn(6)} · {STEPS[step]}</div>

      {step === 0 && (<>
        <div className="field"><label>দোকানের নাম *</label>
          <input placeholder="যেমন: রহিম ফ্যাশন হাউস" value={f.name} onChange={(e) => set("name", e.target.value)} />{err("name")}</div>
        <div className="field"><label>দোকানের ধরন *</label>
          <div className="seg">
            <button type="button" className={f.type === "real" ? "active" : ""} onClick={() => set("type", "real")}>আসল দোকান</button>
            <button type="button" className={f.type === "facebook" ? "active" : ""} onClick={() => set("type", "facebook")}>ফেসবুক</button>
            <button type="button" className={f.type === "virtual" ? "active" : ""} onClick={() => set("type", "virtual")}>ভার্চুয়াল</button>
          </div>
          {f.type === "virtual" && <div className="field-hint">ভার্চুয়াল দোকানের pin শুধু আনুমানিক এলাকা দেখাবে — বাসার ঠিকানা গোপন থাকবে।</div>}
        </div>
        <div className="field"><label>প্রধান ক্যাটাগরি *</label>
          <select value={f.category} onChange={(e) => set("category", e.target.value)}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{CAT_BN[c]}</option>)}
          </select>{err("category")}</div>
        <ImageField label="⭐ Shop profile logo — map-এ দোকানের নামের পাশে এই logo দেখাবে" value={f.logo_url} onChange={(v) => set("logo_url", v)} maxDim={320} />
        <ImageField label="Cover ছবি (যদি থাকে)" value={f.cover_url} onChange={(v) => set("cover_url", v)} maxDim={900} />
        <div className="field"><label>দোকান সম্পর্কে</label>
          <textarea rows={3} placeholder="কী বিক্রি করেন, কেন আপনার দোকান সেরা…" value={f.description} onChange={(e) => set("description", e.target.value)} /></div>
        <div className="field"><label>📣 দোকানের ঘোষণা (shop page-এ দেখাবে, optional)</label>
          <input placeholder="যেমন: ঈদ উপলক্ষে সব পণ্যে ২০% ছাড়!" value={f.announcement} onChange={(e) => set("announcement", e.target.value)} /></div>
      </>)}

      {step === 1 && (<>
        <div className="field"><label>জেলা * (৬৪ জেলা থেকে খুঁজুন)</label>
          <DistrictSelect value={f.district} onChange={(v, id) => setF((p: any) => ({ ...p, district: v, district_id: id || 0, lat: 0, lng: 0 }))} />{err("district")}</div>
        <div className="field"><label>এলাকা *</label>
          <input placeholder="যেমন: মিরপুর ১০" value={f.area} onChange={(e) => set("area", e.target.value)} />{err("area")}</div>
        <div className="field"><label>পুরো ঠিকানা {f.type === "real" ? "*" : "(optional)"}</label>
          <textarea rows={2} placeholder="দোকান নং, মার্কেট, রোড…" value={f.address} onChange={(e) => set("address", e.target.value)} />{err("address")}</div>
        <div className="field"><label>Map-এ click করে দোকানের জায়গায় pin বসান</label>
          <PinPicker lat={f.lat} lng={f.lng} center={center ? { lat: center.lat, lng: center.lng } : null}
            onPick={(lat, lng) => setF((p: any) => ({ ...p, lat, lng }))} />
          <div className="field-hint" style={{ color: f.lat ? "#1E9E4A" : undefined, fontWeight: 700 }}>
            {f.lat ? "✔ Pin বসানো হয়েছে" : `Pin না বসালে ${f.district} জেলার মাঝখানে pin বসবে — ঠিক জায়গায় click করলে ক্রেতা সহজে খুঁজে পাবে`}
          </div>
        </div>
      </>)}

      {step === 2 && (<>
        <div className="field"><label>WhatsApp নম্বর * (ক্রেতা এখানে message করবে)</label>
          <input placeholder="01712345678" inputMode="tel" value={f.whatsapp}
            onChange={(e) => set("whatsapp", cleanPhoneInput(e.target.value))} />{err("whatsapp")}</div>
        <div className="field"><label>Facebook Page link {f.type === "facebook" ? "*" : "(যদি থাকে)"}</label>
          <input placeholder="https://facebook.com/yourpage" value={f.facebook} onChange={(e) => set("facebook", e.target.value)} />{err("facebook")}</div>
        <div className="field"><label>Email (optional)</label>
          <input placeholder="shop@example.com" inputMode="email" value={f.email} onChange={(e) => set("email", e.target.value)} />{err("email")}</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <div className="field"><label>খোলে (সময়)</label>
            <input type="time" value={f.open_time} onChange={(e) => set("open_time", e.target.value)} /></div>
          <div className="field"><label>বন্ধ হয় (সময়)</label>
            <input type="time" value={f.close_time} onChange={(e) => set("close_time", e.target.value)} /></div>
        </div>
        <div className="field"><label>কোন কোন দিন খোলা</label>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {DAY_BN.map((d, i) => {
              const on = f.open_days.split(",").includes(String(i));
              return (
                <button type="button" key={d} className={`chip ${on ? "active" : ""}`}
                  onClick={() => {
                    const days = new Set(f.open_days.split(",").filter(Boolean));
                    on ? days.delete(String(i)) : days.add(String(i));
                    set("open_days", [...days].sort().join(",") || "0,1,2,3,4,5,6");
                  }}>{d}</button>
              );
            })}
          </div>
          <div className="field-hint">এই সময় অনুযায়ী map-এ "● খোলা / ● বন্ধ" দেখাবে।</div>
        </div>
      </>)}

      {step === 3 && (<>
        <VerificationFields value={f} onChange={(patch) => setF((p: any) => ({ ...p, ...patch }))} />
        {err("facebook")}{err("fb_page_name")}{err("fb_followers")}{err("trade_name")}{err("trade_license")}{err("bkash")}
        <p className="field-hint" style={{ lineHeight: 1.6 }}>
          NID/Passport সম্পূর্ণ optional — দিলে ⭐ Verified Pro badge পাবেন, না দিলেও
          Facebook Page (৫০০+ followers) অথবা Trade License দিয়েই দোকান live হবে।
        </p>
      </>)}

      {step === 4 && (<>
        <DeliverySettings value={f} onChange={(patch) => setF((p: any) => ({ ...p, ...patch }))} />
        <div className="field"><label>ডেলিভারি এলাকা</label>
          <input placeholder="সারাদেশ / ঢাকার ভিতরে" value={f.delivery_area} onChange={(e) => set("delivery_area", e.target.value)} /></div>
        <div className="verify-info-box">
          💵 Payment: Cash on Delivery — ক্রেতা পণ্য হাতে পেয়ে টাকা দিবেন।
          কুরিয়ার (Pathao/RedX/Steadfast) আপনি নিজে বুক করবেন, dashboard থেকে
          copy-ready booking summary পাবেন। কোনো commission নেই।
        </div>
      </>)}

      {step === 5 && (<>
        <div className="card" style={{ padding: 14 }}>
          <div style={{ display: "flex", gap: 11, alignItems: "center" }}>
            <ShopLogo name={f.name || "দোকান"} logo={f.logo_url} color="#007AFF" size={52} />
            <div>
              <b style={{ fontSize: 16 }}>{f.name || "—"}</b>
              <div style={{ color: "#636366", fontSize: 12.5, fontWeight: 600 }}>
                {CAT_BN[f.category] || f.category} · {f.area}, {f.district}
              </div>
            </div>
          </div>
          <div className="group" style={{ marginTop: 13 }}>
            <div className="group-row"><span>ধরন</span><b>{f.type === "real" ? "আসল দোকান" : f.type === "facebook" ? "ফেসবুক দোকান" : "ভার্চুয়াল"}</b></div>
            <div className="group-row"><span>WhatsApp</span><b>{f.whatsapp}</b></div>
            <div className="group-row"><span>bKash/Nagad</span><b>{f.bkash}</b></div>
            <div className="group-row"><span>Verification</span><b>{f.verify_path === "trade" ? "Trade License" : `Facebook Page · ${bn(f.fb_followers || 0)} followers`}</b></div>
            <div className="group-row"><span>ডেলিভারি চার্জ</span><b>একই জেলা {taka(Number(f.delivery_same) || 0)} · অন্য জেলা {taka(Number(f.delivery_other) || 0)}</b></div>
            <div className="group-row"><span>খোলার সময়</span><b>{f.open_time} – {f.close_time}</b></div>
          </div>
        </div>
        <div className="field-hint" style={{ marginTop: 11 }}>✔ শর্তে সম্মতি দেওয়া হয়েছে (Verification ধাপে)</div>
        <p className="field-hint" style={{ lineHeight: 1.6 }}>
          জমা দিলে দোকান ⏳ Pending থাকবে। Admin verification approve করলেই map-এ live হবে।
        </p>
      </>)}

      <input style={{ display: "none" }} tabIndex={-1} autoComplete="off" value={f.website} onChange={(e) => set("website", e.target.value)} />
      <div style={{ display: "flex", gap: 9, marginTop: 16 }}>
        {step > 0 && (
          <button type="button" className="btn btn-soft" style={{ flex: "0 0 34%" }}
            onClick={() => { setStep(step - 1); window.scrollTo({ top: 0 }); }}>‹ পিছনে</button>
        )}
        {step < 5
          ? <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={next}>পরের ধাপ ›</button>
          : <button type="button" className="btn btn-primary" style={{ flex: 1 }} disabled={busy} onClick={submit}>
              {busy ? "জমা হচ্ছে…" : "🎉 দোকান জমা দিন"}
            </button>}
      </div>
    </div>
  );
}

function OrderRow({ o, seller, onStatus, flash }: { o: Order; seller?: boolean; onStatus?: (o: Order, s: string) => void; flash?: (ok: boolean, t: string) => void }) {
  const color: Record<string, string> = {
    new: "pill-blue", confirmed: "pill-gold", courier_booked: "pill-blue", shipped: "pill-gold",
    delivered: "pill-green", cancelled: "pill-red", returned: "pill-red",
  };
  const [copied, setCopied] = useState(false);
  const courierSummary =
    `কুরিয়ার বুকিং (BazarMap অর্ডার ${o.order_code || "#" + o.id})\nনাম: ${o.customer_name}\nমোবাইল: ${o.phone}\n` +
    `জেলা: ${o.district || ""}\nঠিকানা: ${o.address}\nপণ্য: ${o.product_name} × ${o.qty}\nCOD amount: ৳${o.total}` +
    (o.note ? `\nনোট: ${o.note}` : "");
  async function copySummary() {
    try { await navigator.clipboard.writeText(courierSummary); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { /* clipboard unavailable */ }
  }
  return (
    <div className="card" style={{ padding: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
        <b style={{ fontSize: 14 }}>অর্ডার {o.order_code || `#${bn(o.id)}`} · {o.product_name} × {bn(o.qty)}</b>
        <span className={`pill ${color[o.status] || "pill-gray"}`}>{ORDER_STATUS_BN[o.status] || o.status}</span>
      </div>
      <div style={{ color: "#636366", fontSize: 12.5, marginTop: 5, lineHeight: 1.55 }}>
        {seller
          ? <>{o.customer_name} · {o.phone}<br />{[o.variant_size, o.variant_color].filter(Boolean).join(' · ')}{o.variant_size || o.variant_color ? <br /> : null}{o.district ? `${o.district} · ` : ""}{o.address}{o.note ? <><br />নোট: {o.note}</> : null}</>
          : <>{o.store_name} · {new Date(o.created_at).toLocaleDateString("bn-BD")}</>}
        <br />{DELIVERY_METHOD_BN[o.delivery_method || "courier"]} · ডেলিভারি চার্জ {o.delivery_charge ? taka(o.delivery_charge) : "ফ্রি"}
        <br />COD মোট: <b style={{ color: "#007AFF" }}>{taka(o.total)}</b>
        <span style={{ color: "#8E8E93" }}> (পণ্য {taka(o.unit_price * o.qty)} + ডেলিভারি {taka(o.delivery_charge)})</span>
        {o.advance_required && <><br /><span style={{ color: "#B8860B", fontWeight: 700 }}>⚠️ ডেলিভারি চার্জ অগ্রিম প্রযোজ্য</span></>}
      </div>
      {seller && onStatus && (
        <div style={{ display: "flex", gap: 6, marginTop: 9, flexWrap: "wrap" }}>
          {o.status === "new" && <button className="chip" onClick={() => onStatus(o, "confirmed")}>✔ নিশ্চিত করুন</button>}
          {(o.status === "confirmed" || o.status === "new") && o.delivery_method === "courier" &&
            <button className="chip" onClick={() => onStatus(o, "courier_booked")}>🚚 কুরিয়ার বুক হয়েছে</button>}
          {(o.status === "courier_booked" || o.status === "confirmed") &&
            <button className="chip" onClick={() => onStatus(o, "shipped")}>📦 পাঠানো হয়েছে</button>}
          {!["delivered", "cancelled", "returned"].includes(o.status) &&
            <button className="chip" onClick={() => onStatus(o, "delivered")}>✅ ডেলিভারি হয়েছে</button>}
          {o.delivery_method === "courier" &&
            <button className="chip" onClick={copySummary}>{copied ? "✔ Copy হয়েছে" : "📋 কুরিয়ার summary copy"}</button>}
          <a className="chip" href={`https://wa.me/${o.phone}`} target="_blank" rel="noreferrer">💬 ক্রেতাকে message</a>
          {!["delivered", "cancelled", "returned"].includes(o.status) &&
            <button className="chip" style={{ color: "#FF3B30" }} onClick={() => onStatus(o, "cancelled")}>বাতিল</button>}
          {["shipped", "courier_booked"].includes(o.status) &&
            <button className="chip" style={{ color: "#FF3B30" }} onClick={() => onStatus(o, "returned")}>↩️ ফেরত এসেছে</button>}
        </div>
      )}
      {seller && o.delivery_method === "courier" && (
        <div style={{ fontSize: 11.5, color: "#8E8E93", marginTop: 7 }}>
          কুরিয়ার (Pathao/RedX/Steadfast) নিজে বুক করুন — উপরের summary copy করে কুরিয়ার app-এ বসালেই হবে।
        </div>
      )}
      {!seller && o.product_id && (
        <div style={{ marginTop: 9 }}>
          <button className="chip" onClick={async () => {
            const r = await fetch(`/api/products/${o.product_id}`);
            const d = await r.json().catch(() => ({}));
            const p = d.product;
            if (!p) { flash?.(false, "পণ্যটি আর পাওয়া যাচ্ছে না"); return; }
            const cart = loadCart();
            const found = cart.find((i) => i.product_id === p.id &&
              i.variant_size === (o.variant_size || "") && i.variant_color === (o.variant_color || ""));
            if (found) found.qty += o.qty;
            else cart.push({
              product_id: p.id, store_id: p.store_id, store_name: p.store_name || o.store_name || "",
              store_district: p.store_district || "", name: p.name, price: p.price,
              image_url: p.image_url || "", qty: o.qty,
              variant_size: o.variant_size || "", variant_color: o.variant_color || "",
              delivery_same: p.store_delivery_same ?? 60, delivery_other: p.store_delivery_other ?? 120,
              free_above: p.store_free_above ?? 1000,
            });
            saveCart(cart);
            flash?.(true, "🛒 Cart-এ যোগ হয়েছে — Cart থেকে অর্ডার করুন");
          }}>🔁 আবার কিনুন</button>
        </div>
      )}
      {!seller && onStatus && o.status === "new" && (
        <button className="chip" style={{ marginTop: 9, color: "#FF3B30" }} onClick={() => onStatus(o, "cancelled")}>
          অর্ডার বাতিল করুন
        </button>
      )}
    </div>
  );
}

function DeliverySettings({ value, onChange }: { value: any; onChange: (patch: any) => void }) {
  return (
    <div className="card" style={{ marginBottom: 11, background: "#F9F9FB", boxShadow: "none" }}>
      <b style={{ fontSize: 14.5 }}>🚚 ডেলিভারি সেটিংস</b>
      <div style={{ fontSize: 12, color: "#8E8E93", fontWeight: 600, margin: "3px 0 11px" }}>
        কুরিয়ার / নিজস্ব ডেলিভারি / পিকআপ — ক্রেতা অর্ডারের সময় বেছে নিবেন। পেমেন্ট COD।
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <div className="field"><label>একই জেলায় চার্জ (টাকা)</label>
          <input inputMode="numeric" value={value.delivery_same ?? 60}
            onChange={(e) => onChange({ delivery_same: e.target.value })} /></div>
        <div className="field"><label>অন্য জেলায় চার্জ (টাকা)</label>
          <input inputMode="numeric" value={value.delivery_other ?? 120}
            onChange={(e) => onChange({ delivery_other: e.target.value })} /></div>
      </div>
      <div className="field"><label>কত টাকার অর্ডারে ডেলিভারি ফ্রি (0 = ফ্রি নাই)</label>
        <input inputMode="numeric" value={value.free_above ?? 1000}
          onChange={(e) => onChange({ free_above: e.target.value })} /></div>
      <label style={{ display: "flex", gap: 9, alignItems: "center", fontSize: 13.5, fontWeight: 600, cursor: "pointer" }}>
        <input type="checkbox" checked={!!value.advance_required} style={{ width: 19, height: 19 }}
          onChange={(e) => onChange({ advance_required: e.target.checked })} />
        ডেলিভারি চার্জ অগ্রিম নিবো (ক্রেতাকে আগেই জানানো হবে)
      </label>
    </div>
  );
}

function ResubmitVerify({ store, flash, reload }: {
  store: Store; flash: (ok: boolean, t: string) => void; reload: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<any>({
    verify_path: store.verify_path || "facebook", verify_name: "", doc_type: "nid",
    doc_number: "", doc_photo: "", fb_followers: "", trade_license: "", trade_photo: "", bkash: "", agreement: false,
    facebook: store.facebook || "", fb_page_name: store.fb_page_name || "", trade_name: store.trade_name || "",
  });
  async function submit() {
    const r = await fetch(`/api/stores/${store.id}`, {
      method: "PATCH",
      headers: authHeaders(true),
      body: JSON.stringify(v),
    });
    const d = await r.json().catch(() => ({}));
    if (r.ok) { flash(true, "✔ Verification আবার জমা হয়েছে!"); setOpen(false); reload(); }
    else flash(false, d.error || "জমা দেওয়া যায়নি।");
  }
  if (!open) return (
    <button className="btn btn-primary btn-sm" style={{ marginTop: 9, maxWidth: 260 }} onClick={() => setOpen(true)}>
      Verification তথ্য জমা দিন
    </button>
  );
  return (
    <div style={{ marginTop: 11 }}>
      <div className="field"><label>Facebook Page link (Facebook path হলে)</label>
        <input placeholder="https://facebook.com/yourpage" value={v.facebook}
          onChange={(e) => setV({ ...v, facebook: e.target.value })} /></div>
      <VerificationFields value={v} onChange={(patch) => setV({ ...v, ...patch })} />
      <button className="btn btn-primary" onClick={submit}>Verification জমা দিন</button>
    </div>
  );
}

function MyStores({ onSelect, flash, reload, goAdd, goAccount }: {
  onSelect: (s: Store) => void; flash: (ok: boolean, t: string) => void; reload: () => void; goAdd: () => void; goAccount: () => void;
}) {
  const [mine, setMine] = useState<Store[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<number | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [myProducts, setMyProducts] = useState<Record<number, Product[]>>({});
  const [prod, setProd] = useState<any>({ name: "", price: "", old_price: "", description: "", image_url: "", images: [], stock: "in", category: "", website: "", brand: "", subcategory: "", sizes: "", colors: "", stock_qty: "", weight: "", return_days: "7", warranty: "", tags: "", sku: "" });
  const [edit, setEdit] = useState<any>({});
  const [offers, setOffers] = useState<Offer[]>([]);
  const [counter, setCounter] = useState<Record<number, string>>({});

  async function loadMine() {
    const h = authHeaders();
    const [r, ro, rf] = await Promise.all([
      fetch("/api/stores?mine=1", { headers: h }),
      fetch("/api/orders?seller=1", { headers: h }),
      fetch("/api/offers?seller=1", { headers: h }),
    ]);
    const d = await r.json(); const dor = await ro.json(); const dof = await rf.json().catch(() => ({}));
    setMine(d.stores || []); setOrders(dor.orders || []); setOffers(dof.offers || []); setLoading(false);
  }
  useEffect(() => { if (savedCustomer()) loadMine(); else setLoading(false); }, []);
  if (!savedCustomer()) {
    return (
      <div className="pad">
        <div className="card login-gate" style={{ marginTop: 26 }}>
          <div style={{ fontSize: 40 }}>🏪</div>
          <h2 style={{ margin: "8px 0 6px", fontSize: 19 }}>Seller Dashboard</h2>
          <p style={{ color: "#636366", fontSize: 13.5, lineHeight: 1.6, margin: 0 }}>
            আপনার দোকান, পণ্য আর অর্ডার দেখতে Seller account-এ login করুন।
          </p>
          <button className="btn btn-primary" style={{ marginTop: 15 }} onClick={goAccount}>Login / Account খুলুন</button>
        </div>
      </div>
    );
  }

  async function loadProducts(storeId: number) {
    const r = await fetch(`/api/stores/${storeId}`);
    const d = await r.json().catch(() => ({}));
    setMyProducts((p) => ({ ...p, [storeId]: d.products || [] }));
  }

  async function addProduct(storeId: number) {
    const r = await fetch("/api/products", {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify({ ...prod, store_id: storeId }),
    });
    const d = await r.json().catch(() => ({}));
    if (r.ok) {
      flash(true, "✔ পণ্য যোগ হয়েছে!");
      setProd({ name: "", price: "", old_price: "", description: "", image_url: "", images: [], stock: "in", category: "", website: "", brand: "", subcategory: "", sizes: "", colors: "", stock_qty: "", weight: "", return_days: "7", warranty: "", tags: "", sku: "" });
      loadMine(); loadProducts(storeId); reload();
    } else flash(false, d.error || "পণ্য যোগ করা যায়নি।");
  }

  async function productAction(p: Product, action: string) {
    const h = authHeaders(true);
    if (action === "delete") {
      if (!confirm(`"${p.name}" মুছে ফেলবেন?`)) return;
      await fetch(`/api/products/${p.id}`, { method: "DELETE", headers: h });
    } else {
      await fetch(`/api/products/${p.id}`, { method: "PATCH", headers: h, body: JSON.stringify({ stock: action }) });
    }
    loadProducts(p.store_id); loadMine(); reload();
  }

  async function saveEdit(s: Store) {
    const r = await fetch(`/api/stores/${s.id}`, {
      method: "PATCH",
      headers: authHeaders(true),
      body: JSON.stringify(edit),
    });
    const d = await r.json().catch(() => ({}));
    if (r.ok) { flash(true, "✔ দোকানের তথ্য update হয়েছে!"); setEditId(null); loadMine(); reload(); }
    else flash(false, d.error || "Update করা যায়নি।");
  }

  async function offerAction(o: Offer, action: string) {
    const price = parseInt(toAsciiDigits(counter[o.id] || ""));
    if (action === "counter" && !(price > 0)) { flash(false, "পাল্টা দাম লিখুন"); return; }
    const r = await fetch("/api/offers", {
      method: "PATCH", headers: authHeaders(true),
      body: JSON.stringify({ id: o.id, action, price: price || undefined }),
    });
    const d = await r.json().catch(() => ({}));
    if (r.ok) {
      flash(true, action === "accept" ? "🎉 দাম মেনে নিয়েছেন — ক্রেতা এখন এই দামে অর্ডার করতে পারবেন"
        : action === "counter" ? "💬 পাল্টা দাম পাঠানো হয়েছে" : "দামাদামি বাদ দেওয়া হয়েছে");
      loadMine();
    } else flash(false, d.error || "করা যায়নি");
  }

  async function orderStatus(o: Order, status: string) {
    const r = await fetch(`/api/orders/${o.id}`, {
      method: "PATCH",
      headers: authHeaders(true),
      body: JSON.stringify({ status }),
    });
    if (r.ok) { flash(true, `অর্ডার #${bn(o.id)} — ${ORDER_STATUS_BN[status]}`); loadMine(); }
    else flash(false, "Status বদলানো যায়নি।");
  }

  async function deleteStore(s: Store) {
    if (!confirm(`"${s.name}" দোকানটি মুছে ফেলবেন? সব পণ্য ও অর্ডারও মুছে যাবে।`)) return;
    const r = await fetch(`/api/stores/${s.id}`, { method: "DELETE", headers: authHeaders() });
    if (r.ok) { flash(true, "দোকান মুছে ফেলা হয়েছে।"); loadMine(); reload(); }
    else flash(false, "মুছতে সমস্যা হয়েছে।");
  }

  const totals = {
    views: mine.reduce((a, s) => a + (s.views || 0), 0),
    wa: mine.reduce((a, s) => a + (s.wa_clicks || 0), 0),
    calls: mine.reduce((a, s) => a + (s.call_clicks || 0), 0),
    orders: orders.length,
    newOrders: orders.filter((o) => o.status === "new").length,
    sales: orders.filter((o) => o.status === "delivered").reduce((a, o) => a + o.total, 0),
  };

  return (
    <div className="pad">
      <h1 className="large-title">আমার দোকান</h1>
      <p className="subtitle">Seller dashboard — অর্ডার, পণ্য আর দোকানের হিসাব এক জায়গায়।</p>
      {loading ? <SkeletonCards n={2} /> :
        mine.length === 0 ? (
          <EmptyState icon="🏪" title="এখনো কোনো দোকান যোগ করেননি"
            sub="Free দোকান যোগ করলেই ক্রেতারা map-এ আপনার দোকান দেখতে পাবেন।"
            action={<button className="btn btn-primary" style={{ maxWidth: 240, margin: "0 auto" }} onClick={goAdd}>Free দোকান যোগ করুন</button>} />
        ) : (
          <>
            <div className="dash-stats">
              <div className="dash-stat"><b>{bn(totals.views)}</b><span>👀 দোকান দেখা</span></div>
              <div className="dash-stat"><b>{bn(totals.wa)}</b><span>💬 WhatsApp click</span></div>
              <div className="dash-stat"><b>{bn(totals.calls)}</b><span>📞 কল click</span></div>
              <div className="dash-stat"><b>{bn(totals.orders)}</b><span>🛒 মোট অর্ডার</span></div>
              <div className="dash-stat"><b style={{ color: totals.newOrders ? "#FF9500" : undefined }}>{bn(totals.newOrders)}</b><span>🆕 নতুন অর্ডার</span></div>
              <div className="dash-stat"><b>{taka(totals.sales)}</b><span>💰 ডেলিভারি বিক্রি</span></div>
            </div>

            <h2 className="section-title">🤝 দামাদামি inbox {offers.filter((o) => o.status === "pending" && o.last_by === "customer").length > 0 &&
              <span className="pill pill-gold">{bn(offers.filter((o) => o.status === "pending" && o.last_by === "customer").length)}টি উত্তরের অপেক্ষায়</span>}</h2>
            {offers.length === 0
              ? <EmptyState icon="🤝" title="এখনো কোনো দামাদামি আসেনি" sub="ক্রেতা দাম প্রস্তাব করলেই এখানে দেখা যাবে — মেনে নিন, পাল্টা দাম দিন বা বাদ দিন।" />
              : <div style={{ display: "grid", gap: 9 }}>
                  {offers.map((o) => (
                    <div key={o.id} className="card" style={{ padding: 12 }}>
                      <div style={{ display: "flex", gap: 9, alignItems: "center" }}>
                        <div className="prod-thumb">{o.product_image ? <img src={o.product_image} alt="" /> : "🛍️"}</div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <b style={{ fontSize: 14 }}>{o.product_name}</b>
                          <div style={{ color: "#636366", fontSize: 12.5, fontWeight: 600 }}>
                            {o.store_name} · ক্রেতা: {o.customer_name} · {bn(o.qty)}টি
                            {[o.variant_size, o.variant_color].filter(Boolean).length ? ` · ${[o.variant_size, o.variant_color].filter(Boolean).join(" · ")}` : ""}
                          </div>
                          <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>
                            দাম {taka(o.list_price)} → প্রস্তাব <span style={{ color: "#007AFF" }}>{taka(o.current_price)}</span>
                            <span className="pill pill-gray" style={{ marginLeft: 6 }}>{OFFER_STATUS_BN[o.status] || o.status}</span>
                          </div>
                          {o.message && <div style={{ fontSize: 12.5, color: "#636366", marginTop: 3 }}>💬 {o.message}</div>}
                        </div>
                      </div>
                      {o.status === "pending" && o.last_by === "customer" && (
                        <div style={{ display: "flex", gap: 7, marginTop: 10, flexWrap: "wrap", alignItems: "center" }}>
                          <button className="btn btn-primary btn-sm" onClick={() => offerAction(o, "accept")}>✔ মেনে নিন {taka(o.current_price)}</button>
                          <input inputMode="numeric" placeholder="পাল্টা দাম" value={counter[o.id] || ""}
                            onChange={(e) => setCounter({ ...counter, [o.id]: toAsciiDigits(e.target.value).replace(/[^\d]/g, "") })}
                            style={{ width: 105, border: "1px solid #D1D1D6", borderRadius: 10, padding: "7px 9px", fontSize: 13, fontWeight: 700 }} />
                          <button className="btn btn-soft btn-sm" onClick={() => offerAction(o, "counter")}>💬 পাল্টা দাম</button>
                          <button className="btn btn-danger btn-sm" style={{ width: 64, flex: "0 0 auto" }} onClick={() => offerAction(o, "reject")}>বাদ দিন</button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>}

            <h2 className="section-title">📥 আসা অর্ডার {totals.newOrders > 0 && <span className="pill pill-gold">{bn(totals.newOrders)}টি নতুন</span>}</h2>
            {orders.length === 0
              ? <EmptyState icon="🛒" title="এখনো কোনো অর্ডার আসেনি" sub="ক্রেতা অর্ডার করলেই এখানে দেখা যাবে।" />
              : <div style={{ display: "grid", gap: 9 }}>{orders.map((o) => <OrderRow key={o.id} o={o} seller onStatus={orderStatus} />)}</div>}

            <h2 className="section-title">আমার দোকানসমূহ</h2>
            <div style={{ display: "grid", gap: 11 }}>
              {mine.map((s) => (
                <div key={s.id} className="card">
                  <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                    <ShopLogo name={s.name} logo={s.logo_url} color={s.color} size={50} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <b>{s.name}</b>
                      <div style={{ color: "#8E8E93", fontSize: 12.5, fontWeight: 600 }}>
                        {s.area}, {s.district} · {bn(s.product_count)}টি পণ্য · ★ {bn(s.rating || "—")} · 👀 {bn(s.views || 0)} · 🛒 {bn(s.order_count || 0)}
                      </div>
                    </div>
                  </div>
                  {s.verification_status !== "verified" && (
                    <div className={`notice ${s.verification_status === "rejected" ? "notice-err" : ""}`}
                      style={{ margin: "11px 0 0", background: s.verification_status === "rejected" ? undefined : "#FFF3D6", color: s.verification_status === "rejected" ? undefined : "#8A6100" }}>
                      {s.verification_status === "name_mismatch"
                        ? <>⚠️ <b>দোকানের নাম আর Facebook Page / Trade License-এর নাম এক হতে হবে।</b>
                            দোকান: "{s.name}" · {s.verify_path === "trade" ? `License: "${s.trade_name || "—"}"` : `Page: "${s.fb_page_name || "—"}"`} —
                            নাম ঠিক করে আবার verification জমা দিন। নাম না মিললে দোকান live হবে না ও পণ্য যোগ করা যাবে না।</>
                        : s.verification_status === "rejected"
                        ? <>❌ Verification rejected{s.reject_reason ? `: ${s.reject_reason}` : ""} — তথ্য ঠিক করে আবার জমা দিন।</>
                        : <>⏳ Verification pending — admin approve করলেই দোকান map-এ live হবে ও অর্ডার আসবে। ততক্ষণে পণ্য যোগ করে রাখুন।</>}
                      <ResubmitVerify store={s} flash={flash} reload={() => { loadMine(); reload(); }} />
                    </div>
                  )}
                  {s.pending_name && (
                    <div className="notice" style={{ margin: "11px 0 0", background: "#FFF3D6", color: "#8A6100" }}>
                      ✏️ নতুন নাম "{s.pending_name}" admin approval-এর অপেক্ষায় — approve হলে নাম বদলাবে।
                    </div>
                  )}
                  {s.verification_status === "verified" && (
                    <div style={{ marginTop: 9 }}><span className="pill pill-green">
                        {s.doc_verified ? "⭐ Level 2 Verified Pro — দোকান live" : "✔ Level 1 verified — দোকান live"}
                      </span>
                      {!s.doc_verified && (
                        <span style={{ fontSize: 12, color: "#636366", fontWeight: 600 }}>
                          {" "}NID/Passport যাচাই করলে Verified badge ও Featured/Pro পাবেন — Edit থেকে জমা দিন।
                        </span>
                      )}</div>
                  )}
                  {(() => {
                    const plan = s.plan || "free";
                    const exp = s.plan_expires_at ? new Date(s.plan_expires_at) : null;
                    const daysLeft = exp ? Math.ceil((exp.getTime() - Date.now()) / 86400000) : null;
                    const expired = plan === "free" && !!exp && exp.getTime() <= Date.now();
                    return (
                      <div className="card" style={{ background: "#F9F9FB", boxShadow: "none", padding: 12, marginTop: 11 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                          <b style={{ fontSize: 14 }}>💎 Plan: {PLAN_INFO[plan]?.name || "Free"}</b>
                          <span className={`pill ${plan === "pro" ? "pill-gold" : plan === "featured" ? "pill-blue" : "pill-gray"}`}>
                            {plan === "free" ? "Free" : `${bn(daysLeft ?? 0)} দিন বাকি`}
                          </span>
                        </div>
                        <div style={{ fontSize: 12.5, color: "#636366", fontWeight: 600, marginTop: 5, lineHeight: 1.6 }}>
                          {expired
                            ? "⚠️ আপনার plan-এর মেয়াদ শেষ — দোকান Free plan-এ ফিরে গেছে। Renew করতে নিচে request পাঠান।"
                            : plan !== "free"
                              ? `মেয়াদ শেষ: ${exp?.toLocaleDateString("bn-BD")}${daysLeft !== null && daysLeft <= 7 ? " — শীঘ্রই শেষ হবে, renew করে রাখুন!" : ""} · ${PLAN_INFO[plan].limit}`
                              : "Featured (৳299/মাস): Map/Home/Search-এ আগে + ১০০ পণ্য। Pro (৳499/মাস): সবার আগে + সীমাহীন পণ্য। Commission নেই।"}
                          {!s.doc_verified && plan === "free" && <><br />⭐ Featured/Pro-র জন্য আগে NID/Passport দিয়ে Level 2 Verified Pro হতে হবে।</>}
                          {s.plan_requested && <><br />⏳ <b>{PLAN_INFO[s.plan_requested]?.name}</b> upgrade request পাঠানো হয়েছে — WhatsApp-এ bKash payment করে screenshot পাঠান, admin activate করবেন।</>}
                        </div>
                        <div style={{ display: "flex", gap: 7, marginTop: 10, flexWrap: "wrap" }}>
                          {["featured", "pro"].filter((p) => p !== plan).map((p) => (
                            <button key={p} className="btn btn-primary btn-sm" onClick={async () => {
                              const r = await fetch(`/api/stores/${s.id}`, {
                                method: "PATCH", headers: authHeaders(true),
                                body: JSON.stringify({ upgrade_request: p }),
                              });
                              if (r.ok) { flash(true, `✔ ${PLAN_INFO[p].name} upgrade request পাঠানো হয়েছে — WhatsApp-এ payment করুন`); loadMine(); }
                              else flash(false, "Request পাঠানো যায়নি");
                            }}>⬆️ {PLAN_INFO[p].name} · {taka(PLAN_INFO[p].price)}/মাস</button>
                          ))}
                          <a className="btn btn-wa btn-sm" target="_blank" rel="noreferrer"
                            href={`https://wa.me/${OWNER_WHATSAPP}?text=${encodeURIComponent(`আসসালামু আলাইকুম, আমার দোকান "${s.name}"-এর জন্য BazarMap BD plan upgrade করতে চাই। bKash নম্বর দিন।`)}`}>
                            💬 WhatsApp-এ payment
                          </a>
                        </div>
                      </div>
                    );
                  })()}
                  <div style={{ display: "flex", gap: 7, marginTop: 12, flexWrap: "wrap" }}>
                    <button className="btn btn-soft btn-sm" onClick={() => onSelect(s)}>দোকান দেখুন</button>
                    <button className="btn btn-sm" style={isLiveNow(s)
                      ? { background: "#DC2626", color: "#fff" }
                      : { background: "#FFECEC", color: "#DC2626" }}
                      onClick={async () => {
                        const r = await fetch(`/api/stores/${s.id}`, {
                          method: "PATCH", headers: authHeaders(true),
                          body: JSON.stringify({ live: !isLiveNow(s) }),
                        });
                        if (r.ok) {
                          flash(true, isLiveNow(s) ? "LIVE বন্ধ হয়েছে" : "🔴 LIVE চালু! Map-এ ● LIVE দেখাবে (২ ঘণ্টা)");
                          loadMine(); reload();
                        } else flash(false, "LIVE বদলানো যায়নি");
                      }}>
                      {isLiveNow(s) ? "● LIVE চলছে — বন্ধ করুন" : "🔴 LIVE বিক্রি শুরু করুন"}
                    </button>
                    <button className="btn btn-primary btn-sm" onClick={() => {
                      const next = openId === s.id ? null : s.id;
                      setOpenId(next); if (next) loadProducts(s.id);
                    }}>পণ্য manage</button>
                    <button className="btn btn-soft btn-sm" onClick={() => {
                      if (editId === s.id) setEditId(null);
                      else {
                        setEditId(s.id);
                        setEdit({ name: s.name, area: s.area, district: s.district, category: s.category, type: s.type,
                          whatsapp: s.whatsapp, facebook: s.facebook, description: s.description, hours: s.hours,
                          delivery_area: s.delivery_area, delivery_charge: s.delivery_charge,
                          delivery_same: s.delivery_same ?? 60, delivery_other: s.delivery_other ?? 120,
                          free_above: s.free_above ?? 1000, advance_required: !!s.advance_required,
                          open_time: s.open_time || "09:00", close_time: s.close_time || "22:00",
                          open_days: s.open_days || "0,1,2,3,4,5,6", announcement: s.announcement || "",
                          logo_url: s.logo_url || "", cover_url: s.cover_url || "",
                          damadam_enabled: s.damadam_enabled !== false, damadam_min_pct: s.damadam_min_pct ?? 70,
                          damadam_auto_accept_pct: s.damadam_auto_accept_pct ?? 0 });
                      }
                    }}>✏️ Edit</button>
                    <button className="btn btn-danger btn-sm" style={{ width: 58, flex: "0 0 auto" }} onClick={() => deleteStore(s)}>মুছুন</button>
                  </div>

                  {editId === s.id && (
                    <div style={{ marginTop: 13 }}>
                      <div className="field"><label>দোকানের নাম</label>
                        <input value={edit.name || ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                        <div className="field"><label>জেলা</label>
                          <DistrictSelect value={edit.district || "ঢাকা"} onChange={(v, id) => setEdit({ ...edit, district: v, district_id: id || 0 })} /></div>
                        <div className="field"><label>ক্যাটাগরি</label>
                          <select value={edit.category || "Fashion"} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>
                            {CATEGORIES.map((c) => <option key={c} value={c}>{CAT_BN[c]}</option>)}
                          </select></div>
                      </div>
                      <div className="field"><label>এলাকা</label>
                        <input value={edit.area || ""} onChange={(e) => setEdit({ ...edit, area: e.target.value })} /></div>
                      <div className="field"><label>WhatsApp নম্বর</label>
                        <input inputMode="tel" value={edit.whatsapp || ""} onChange={(e) => setEdit({ ...edit, whatsapp: e.target.value })} /></div>
                      <div className="field"><label>Facebook Page link</label>
                        <input value={edit.facebook || ""} onChange={(e) => setEdit({ ...edit, facebook: e.target.value })} /></div>
                      <div className="field"><label>বিবরণ</label>
                        <textarea rows={2} value={edit.description || ""} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></div>
                      <ImageField label="⭐ Shop profile logo — map-এ নামের পাশে দেখাবে" value={edit.logo_url || ""} onChange={(v) => setEdit({ ...edit, logo_url: v })} maxDim={320} />
                      <ImageField label="Cover ছবি" value={edit.cover_url || ""} onChange={(v) => setEdit({ ...edit, cover_url: v })} maxDim={900} />
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                        <div className="field"><label>খোলে (সময়)</label>
                          <input type="time" value={edit.open_time || "09:00"} onChange={(e) => setEdit({ ...edit, open_time: e.target.value })} /></div>
                        <div className="field"><label>বন্ধ হয় (সময়)</label>
                          <input type="time" value={edit.close_time || "22:00"} onChange={(e) => setEdit({ ...edit, close_time: e.target.value })} /></div>
                      </div>
                      <div className="field"><label>কোন কোন দিন খোলা</label>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {DAY_BN.map((d, i) => {
                            const on = String(edit.open_days || "").split(",").includes(String(i));
                            return (
                              <button type="button" key={d} className={`chip ${on ? "active" : ""}`}
                                onClick={() => {
                                  const days = new Set(String(edit.open_days || "").split(",").filter(Boolean));
                                  on ? days.delete(String(i)) : days.add(String(i));
                                  setEdit({ ...edit, open_days: [...days].sort().join(",") || "0,1,2,3,4,5,6" });
                                }}>{d}</button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="field"><label>📣 দোকানের ঘোষণা (optional)</label>
                        <input placeholder="যেমন: আজ সব পণ্যে ২০% ছাড়!" value={edit.announcement || ""}
                          onChange={(e) => setEdit({ ...edit, announcement: e.target.value })} /></div>
                      <div className="field"><label>ডেলিভারি চার্জ</label>
                        <input inputMode="numeric" value={edit.delivery_charge ?? ""} onChange={(e) => setEdit({ ...edit, delivery_charge: e.target.value })} /></div>
                      <DeliverySettings value={edit} onChange={(patch) => setEdit({ ...edit, ...patch })} />
                      <div className="card" style={{ background: "#FFFBEB", boxShadow: "none", padding: 12, marginBottom: 12 }}>
                        <label style={{ display: "flex", gap: 9, alignItems: "center", fontSize: 14, fontWeight: 800, cursor: "pointer" }}>
                          <input type="checkbox" checked={edit.damadam_enabled !== false} style={{ width: 19, height: 19 }}
                            onChange={(e) => setEdit({ ...edit, damadam_enabled: e.target.checked })} />
                          🤝 দামাদামি চালু রাখুন
                        </label>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 10 }}>
                          <div className="field"><label>সর্বনিম্ন কত % পর্যন্ত ছাড়</label>
                            <input inputMode="numeric" placeholder="70" value={edit.damadam_min_pct ?? 70}
                              onChange={(e) => setEdit({ ...edit, damadam_min_pct: e.target.value })} />
                            <div className="field-hint">এর কম প্রস্তাব নিজে নিজে বাদ যাবে।</div></div>
                          <div className="field"><label>Auto-accept % (0 = বন্ধ)</label>
                            <input inputMode="numeric" placeholder="0" value={edit.damadam_auto_accept_pct ?? 0}
                              onChange={(e) => setEdit({ ...edit, damadam_auto_accept_pct: e.target.value })} />
                            <div className="field-hint">এই % বা বেশি দাম বললেই নিজে মেনে নিবে।</div></div>
                        </div>
                      </div>
                      <button className="btn btn-primary" onClick={() => saveEdit(s)}>Save করুন</button>
                    </div>
                  )}

                  {openId === s.id && (
                    <div style={{ marginTop: 13 }}>
                      {(myProducts[s.id] || []).length > 0 && (
                        <div style={{ display: "grid", gap: 8, marginBottom: 13 }}>
                          {(myProducts[s.id] || []).map((p) => (
                            <div key={p.id} style={{ display: "flex", gap: 9, alignItems: "center", background: "#F9F9FB", borderRadius: 14, padding: 9 }}>
                              <div className="prod-thumb">
                                {p.image_url ? <img src={p.image_url} alt="" /> : "🛍️"}
                              </div>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <b style={{ fontSize: 13.5 }}>{p.name}</b>
                                <div style={{ fontSize: 12, color: "#636366" }}>{taka(p.price)} · {p.stock === "in" ? "স্টকে আছে" : p.stock === "low" ? "অল্প বাকি" : "স্টক শেষ"}</div>
                              </div>
                              <select value={p.stock} onChange={(e) => productAction(p, e.target.value)}
                                style={{ border: 0, background: "#fff", borderRadius: 9, padding: "6px 7px", fontSize: 12, fontWeight: 700, boxShadow: "inset 0 0 0 .5px #D1D1D6" }}>
                                <option value="in">স্টকে আছে</option>
                                <option value="low">অল্প বাকি</option>
                                <option value="out">স্টক শেষ</option>
                              </select>
                              <button className="chip" title="দামাদামি on/off" onClick={async () => {
                                await fetch(`/api/products/${p.id}`, { method: "PATCH", headers: authHeaders(true),
                                  body: JSON.stringify({ damadam_enabled: p.damadam_enabled === false }) });
                                loadProducts(p.store_id); reload();
                              }}>{p.damadam_enabled === false ? "🤝 বন্ধ" : "🤝 চালু"}</button>
                              <button className="chip" style={{ color: "#FF3B30" }} onClick={() => productAction(p, "delete")}>মুছুন</button>
                            </div>
                          ))}
                        </div>
                      )}
                      <h3 style={{ fontSize: 15, margin: "0 0 10px" }}>＋ নতুন পণ্য যোগ করুন</h3>
                      <div className="field"><label>পণ্যের নাম *</label>
                        <input placeholder="যেমন: প্রিমিয়াম পাঞ্জাবি" value={prod.name} onChange={(e) => setProd({ ...prod, name: e.target.value })} /></div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                        <div className="field"><label>দাম (টাকা) *</label>
                          <input inputMode="numeric" placeholder="1450" value={prod.price} onChange={(e) => setProd({ ...prod, price: e.target.value })} /></div>
                        <div className="field"><label>আগের দাম (যদি থাকে)</label>
                          <input inputMode="numeric" placeholder="1850" value={prod.old_price} onChange={(e) => setProd({ ...prod, old_price: e.target.value })} /></div>
                      </div>
                      <div className="field"><label>ক্যাটাগরি</label>
                        <select value={prod.category || s.category} onChange={(e) => setProd({ ...prod, category: e.target.value })}>
                          {CATEGORIES.map((c) => <option key={c} value={c}>{CAT_BN[c]}</option>)}
                        </select></div>
                      <div className="field"><label>বিবরণ</label>
                        <input placeholder="কটন, সব সাইজ available" value={prod.description} onChange={(e) => setProd({ ...prod, description: e.target.value })} /></div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                        <div className="field"><label>Brand</label>
                          <input placeholder="যেমন: Aarong" value={prod.brand} onChange={(e) => setProd({ ...prod, brand: e.target.value })} /></div>
                        <div className="field"><label>Subcategory</label>
                          <input placeholder="যেমন: পাঞ্জাবি" value={prod.subcategory} onChange={(e) => setProd({ ...prod, subcategory: e.target.value })} /></div>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                        <div className="field"><label>Size options (কমা দিয়ে)</label>
                          <input placeholder="M, L, XL" value={prod.sizes} onChange={(e) => setProd({ ...prod, sizes: e.target.value })} /></div>
                        <div className="field"><label>Color options (কমা দিয়ে)</label>
                          <input placeholder="কালো, সাদা, নীল" value={prod.colors} onChange={(e) => setProd({ ...prod, colors: e.target.value })} /></div>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                        <div className="field"><label>স্টক পরিমাণ</label>
                          <input inputMode="numeric" placeholder="যেমন: 50" value={prod.stock_qty} onChange={(e) => setProd({ ...prod, stock_qty: e.target.value })} /></div>
                        <div className="field"><label>ওজন</label>
                          <input placeholder="যেমন: 500g" value={prod.weight} onChange={(e) => setProd({ ...prod, weight: e.target.value })} /></div>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                        <div className="field"><label>রিটার্ন (দিন)</label>
                          <input inputMode="numeric" value={prod.return_days} onChange={(e) => setProd({ ...prod, return_days: e.target.value })} /></div>
                        <div className="field"><label>Warranty</label>
                          <input placeholder="যেমন: 6 মাস" value={prod.warranty} onChange={(e) => setProd({ ...prod, warranty: e.target.value })} /></div>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                        <div className="field"><label>Tags / keywords</label>
                          <input placeholder="eid, cotton, premium" value={prod.tags} onChange={(e) => setProd({ ...prod, tags: e.target.value })} /></div>
                        <div className="field"><label>SKU (optional)</label>
                          <input placeholder="যেমন: PNJ-001" value={prod.sku} onChange={(e) => setProd({ ...prod, sku: e.target.value })} /></div>
                      </div>
                      {[0, 1, 2, 3, 4].map((i) => (
                        <ImageField key={i} label={`পণ্যের ছবি ${bn(i + 1)}${i === 0 ? " (প্রধান)" : ""}`}
                          value={(prod.images || [])[i] || ""}
                          onChange={(v) => {
                            const imgs = [...(prod.images || [])];
                            if (v) imgs[i] = v; else imgs.splice(i, 1);
                            setProd({ ...prod, images: imgs.filter(Boolean).slice(0, 5), image_url: imgs[0] || "" });
                          }} />
                      ))}
                      <div className="field"><label>স্টক</label>
                        <div className="seg">
                          <button className={prod.stock === "in" ? "active" : ""} onClick={() => setProd({ ...prod, stock: "in" })}>স্টকে আছে</button>
                          <button className={prod.stock === "low" ? "active" : ""} onClick={() => setProd({ ...prod, stock: "low" })}>অল্প বাকি</button>
                          <button className={prod.stock === "out" ? "active" : ""} onClick={() => setProd({ ...prod, stock: "out" })}>স্টক শেষ</button>
                        </div>
                      </div>
                      <label style={{ display: "flex", gap: 9, alignItems: "center", fontSize: 13.5, fontWeight: 700, cursor: "pointer", marginBottom: 11 }}>
                        <input type="checkbox" checked={prod.damadam_enabled !== false} style={{ width: 19, height: 19 }}
                          onChange={(e) => setProd({ ...prod, damadam_enabled: e.target.checked })} />
                        🤝 এই পণ্যে দামাদামি চলবে
                      </label>
                      <button className="btn btn-wa" onClick={() => addProduct(s.id)}>পণ্য যোগ করুন</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
    </div>
  );
}

function PinBoxes({ value, onChange, idPrefix = "pin" }: { value: string; onChange: (v: string) => void; idPrefix?: string }) {
  return (
    <div className="pin-boxes">
      {[0, 1, 2, 3].map((i) => (
        <input key={i} id={`${idPrefix}-${i}`} inputMode="numeric" pattern="[0-9]*" autoComplete="one-time-code" type="password" maxLength={1}
          value={value[i] || ""} aria-label={`PIN ${i + 1}`}
          onChange={(e) => {
            const d = toAsciiDigits(e.target.value).replace(/[^\d]/g, "").slice(-1);
            const next = (value.slice(0, i) + d + value.slice(i + 1)).slice(0, 4);
            onChange(next);
            if (d && i < 3) document.getElementById(`${idPrefix}-${i + 1}`)?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !value[i] && i > 0) {
              onChange(value.slice(0, i - 1));
              document.getElementById(`${idPrefix}-${i - 1}`)?.focus();
            }
          }} />
      ))}
    </div>
  );
}

function CustomerAccount({ flash, onCancelOrder, goAdd, goGuest, goMine, onAuthChange }: {
  flash: (ok: boolean, t: string) => void; onCancelOrder: (o: Order) => void;
  goAdd: () => void; goGuest: () => void; goMine?: () => void; onAuthChange?: () => void;
}) {
  const [acc, setAcc] = useState<{ customer: Customer; token: string } | null>(null);
  const [mode, setMode] = useState<"login" | "register">("register");
  const [f, setF] = useState({ name: "", phone: "", pin: "", pin2: "", district: "ঢাকা", district_id: 0, address: "", agreement: false });
  const [busy, setBusy] = useState(false);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState("");
  const [forgot, setForgot] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<any[]>([]);
  const [newAddr, setNewAddr] = useState({ label: "বাসা", district: "ঢাকা", address: "" });
  const [track, setTrack] = useState({ order_code: "", phone: "" });
  const [myOffers, setMyOffers] = useState<Offer[]>([]);
  const [counterBack, setCounterBack] = useState<Record<number, string>>({});
  async function loadOffers(token: string) {
    const r = await fetch("/api/offers", { headers: { "x-customer-token": token } });
    const d = await r.json().catch(() => ({}));
    setMyOffers(d.offers || []);
  }
  async function offerAct(o: Offer, action: string) {
    const price = parseInt(toAsciiDigits(counterBack[o.id] || ""));
    if (action === "counter_back" && !(price > 0)) { flash(false, "নতুন দাম লিখুন"); return; }
    const r = await fetch("/api/offers", {
      method: "PATCH", headers: authHeaders(true),
      body: JSON.stringify({ id: o.id, action, price: price || undefined }),
    });
    const d = await r.json().catch(() => ({}));
    if (r.ok) {
      flash(true, action === "accept_counter" ? "🎉 দাম ঠিক হয়েছে — এখন এই দামে অর্ডার করুন"
        : action === "counter_back" ? "💬 নতুন প্রস্তাব পাঠানো হয়েছে" : "দামাদামি বাদ দেওয়া হয়েছে");
      if (acc) loadOffers(acc.token);
    } else flash(false, d.error || "করা যায়নি");
  }
  function buyAtOffer(o: Offer) {
    const cart = loadCart().filter((i) => i.offer_id !== o.id);
    cart.push({
      product_id: o.product_id, store_id: o.store_id, store_name: o.store_name,
      store_district: o.store_district, name: o.product_name, price: o.current_price,
      list_price: o.list_price, offer_id: o.id, image_url: o.product_image || "",
      qty: o.qty || 1, variant_size: o.variant_size || "", variant_color: o.variant_color || "",
      delivery_same: o.store_delivery_same ?? 60, delivery_other: o.store_delivery_other ?? 120,
      free_above: o.store_free_above ?? 1000,
    });
    saveCart(cart);
    flash(true, `🛒 দামাদামির দাম ${taka(o.current_price)}-এ Cart-এ যোগ হয়েছে — Cart থেকে অর্ডার করুন`);
    window.scrollTo({ top: 0 });
  }
  const [tracked, setTracked] = useState<Order | null>(null);

  async function loadMe(token: string) {
    const r = await fetch("/api/customers/me", { headers: { "x-customer-token": token } });
    if (!r.ok) { localStorage.removeItem("bm_customer"); setAcc(null); return; }
    const d = await r.json();
    setOrders(d.orders || []); setAddresses(d.addresses || []); loadOffers(token);
    setAcc((prev) => prev ? { ...prev, customer: d.customer } : prev);
  }
  useEffect(() => {
    const saved = savedCustomer();
    if (saved) { setAcc(saved); loadMe(saved.token); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit() {
    const e: Record<string, string> = {};
    if (!isValidBdPhone(f.phone)) e.phone = "সঠিক মোবাইল নম্বর দিন — যেমন 01712345678";
    if (mode === "register" && f.name.trim().length < 2) e.name = "আপনার পুরো নাম দিন";
    if (f.pin.length !== 4) e.pin = "৪ সংখ্যার PIN দিন (শুধু সংখ্যা)";
    if (mode === "register" && f.pin.length === 4 && f.pin !== f.pin2) e.pin2 = "দুইবার দেওয়া PIN মিলছে না — একই PIN আবার দিন";
    if (mode === "register" && !f.agreement) e.agreement = "এগিয়ে যেতে শর্তে tick দিন";
    setErrs(e); setBanner("");
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const r = await fetch(`/api/customers/${mode}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, district_id: f.district_id || undefined, pin_confirm: f.pin2, role: "customer", owner_token: ownerToken() }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        localStorage.setItem("bm_customer", JSON.stringify(d));
        setAcc(d); loadMe(d.token); onAuthChange?.();
        flash(true, mode === "register" ? "🎉 Account তৈরি হয়েছে!" : "স্বাগতম ফিরে আসায়!");
        // One account: stay on Account page — seller mode is activated
        // from there ("Seller hote chan? Dokan khulun") or the dashboard.
      } else {
        if (d.code === "exists") {
          setMode("login"); setF((p) => ({ ...p, pin: "", pin2: "" }));
          setBanner("এই নম্বরে আগেই account আছে। আপনার ৪ সংখ্যার PIN দিয়ে নিচে login করুন। PIN ভুলে গেলে 'PIN ভুলে গেছেন?' দেখুন।");
        } else if (d.code === "no_account") {
          setMode("register");
          setBanner("এই নম্বরে এখনো account নেই। নাম আর PIN দিয়ে নিচে account খুলুন — ১ মিনিট লাগবে।");
        } else setBanner(d.error || "সমস্যা হয়েছে, আবার চেষ্টা করুন।");
      }
    } catch { flash(false, "Internet সমস্যা — আবার চেষ্টা করুন।"); }
    setBusy(false);
  }
  async function logout() {
    if (acc) fetch("/api/customers/logout", {
      method: "POST", headers: { "x-customer-token": acc.token },
    }).catch(() => {});
    localStorage.removeItem("bm_customer"); setAcc(null); setOrders([]); setAddresses([]); onAuthChange?.();
    flash(true, "Logout হয়েছে।");
  }
  async function saveProfile() {
    if (!acc) return;
    const r = await fetch("/api/customers/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-customer-token": acc.token },
      body: JSON.stringify(acc.customer),
    });
    const d = await r.json().catch(() => ({}));
    if (r.ok) {
      const next = { ...acc, customer: d.customer };
      localStorage.setItem("bm_customer", JSON.stringify(next)); setAcc(next);
      flash(true, "✔ Profile save হয়েছে!");
    } else flash(false, "Save করা যায়নি।");
  }
  async function addAddress() {
    if (!acc) return;
    const r = await fetch("/api/customers/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-customer-token": acc.token },
      body: JSON.stringify(newAddr),
    });
    if (r.ok) { flash(true, "✔ ঠিকানা যোগ হয়েছে!"); setNewAddr({ label: "বাসা", district: "ঢাকা", address: "" }); loadMe(acc.token); }
    else flash(false, "ঠিকানা যোগ করা যায়নি।");
  }
  async function trackOrder() {
    const r = await fetch("/api/orders/track", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(track),
    });
    const d = await r.json().catch(() => ({}));
    if (r.ok) setTracked(d.order);
    else { setTracked(null); flash(false, d.error || "অর্ডার পাওয়া যায়নি।"); }
  }

  return (
    <div>
      {!acc ? (
        <div className="signup-wrap">
          <div className="signup-logo">🗺️</div>
          <h2 className="signup-title">BazarMap BD-তে স্বাগতম</h2>
          <p className="signup-sub">৬৪ জেলার দোকান, এক map-এ</p>
          <div className="seg" style={{ marginBottom: 10 }}>
            <button className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setErrs({}); }}>Login</button>
            <button className={mode === "register" ? "active" : ""} onClick={() => { setMode("register"); setErrs({}); }}>নতুন Account</button>
          </div>
          <p className="signup-sub" style={{ marginTop: -4 }}>
            একটাই account — কেনাকাটাও হবে, চাইলে পরে দোকানও খুলতে পারবেন।
          </p>
          {banner && <div className="notice notice-err" style={{ textAlign: "left", marginBottom: 12 }}>{banner}</div>}
          <div className="card" style={{ textAlign: "left" }}>
            {mode === "register" && (
              <div className="field"><label>আপনার নাম</label>
                <input placeholder="যেমন: রহিম উদ্দিন" value={f.name} autoComplete="name" onChange={(e) => setF({ ...f, name: e.target.value })} />
                {errs.name && <div className="field-error">{errs.name}</div>}</div>
            )}
            <div className="field"><label>WhatsApp নম্বর</label>
              <input placeholder="01712345678" inputMode="tel" autoComplete="tel" value={f.phone}
                onChange={(e) => setF({ ...f, phone: cleanPhoneInput(e.target.value) })} />
              {errs.phone ? <div className="field-error">{errs.phone}</div>
                : <div className="field-hint">বাংলা সংখ্যায় লিখলেও চলবে। এই নম্বরই আপনার login ID।</div>}</div>
            {mode === "register" && (
              <div className="field"><label>আপনার জেলা</label>
                <DistrictSelect value={f.district} onChange={(v, id) => setF({ ...f, district: v, district_id: id || 0 })} /></div>
            )}
            <div className="field" style={{ marginBottom: 4 }}>
              <label style={{ textAlign: "center" }}>৪ সংখ্যার PIN {mode === "register" ? "তৈরি করুন" : "দিন"}</label>
              <PinBoxes value={f.pin} onChange={(v) => setF({ ...f, pin: v })} />
              {errs.pin && <div className="field-error" style={{ textAlign: "center" }}>{errs.pin}</div>}
            </div>
            {mode === "register" && (
              <div className="field" style={{ marginBottom: 4 }}>
                <label style={{ textAlign: "center" }}>আবার PIN দিন (confirm)</label>
                <PinBoxes value={f.pin2} onChange={(v) => setF({ ...f, pin2: v })} idPrefix="pin2" />
                {errs.pin2 && <div className="field-error" style={{ textAlign: "center" }}>{errs.pin2}</div>}
              </div>
            )}
            {mode === "register" && (<>
              <label style={{ display: "flex", gap: 9, alignItems: "flex-start", fontSize: 12.5, color: "#636366", margin: "10px 0 2px", cursor: "pointer" }}>
                <input type="checkbox" checked={f.agreement} style={{ marginTop: 2, width: 17, height: 17 }}
                  onChange={(e) => setF({ ...f, agreement: e.target.checked })} />
                <span>আমি BazarMap BD-র শর্তে সম্মত — আসল তথ্য দিবো, প্রতারণা করলে account বন্ধ হতে পারে।</span>
              </label>
              {errs.agreement && <div className="field-error">{errs.agreement}</div>}
            </>)}
            {mode === "register" && (
              <div className="verify-info-box">
                🏪 দোকান খুলতে চাইলে account খোলার পর <b>"Seller হতে চান? দোকান খুলুন"</b> থেকে
                দোকানের তথ্য ও verification দিন — আলাদা seller account লাগবে না।
              </div>
            )}
            <button className="btn btn-primary" style={{ marginTop: 12, opacity: busy ? 0.6 : 1 }}
              disabled={busy} onClick={submit}>
              {busy ? "অপেক্ষা করুন…" : mode === "login" ? "Login করুন" : "Account খুলুন"}
            </button>
            {mode === "login" && (
              <div style={{ textAlign: "center", marginTop: 10 }}>
                <button className="link-btn" onClick={() => setForgot(!forgot)}>PIN ভুলে গেছেন?</button>
                {forgot && (
                  <p style={{ fontSize: 12.5, color: "#636366", margin: "8px 0 0", lineHeight: 1.6 }}>
                    PIN reset করতে BazarMap BD admin-কে WhatsApp-এ আপনার নম্বরটি পাঠান —
                    যাচাই করে admin নতুন PIN বসিয়ে দিবেন। তারপর সেই PIN দিয়ে login করে
                    profile থেকে PIN বদলে নিন।
                  </p>
                )}
              </div>
            )}
            <div style={{ textAlign: "center", marginTop: 12, fontSize: 13.5 }}>
              {mode === "register"
                ? <>আগে থেকে account আছে? <button className="link-btn" onClick={() => setMode("login")}>Login করুন</button></>
                : <>নতুন এখানে? <button className="link-btn" onClick={() => setMode("register")}>Account খুলুন</button></>}
            </div>
          </div>
          <button className="guest-link" onClick={goGuest}>Account ছাড়াই কেনাকাটা করুন →</button>
          <p className="signup-note">Account ছাড়াও অর্ডার করা যায় — নাম, মোবাইল আর ঠিকানা দিলেই হবে।</p>
        </div>
      ) : (
        <>
          <div className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <b style={{ fontSize: 16.5 }}>👤 {acc.customer.name}</b>
                <div style={{ color: "#8E8E93", fontSize: 12.5, fontWeight: 600 }}>
                  {acc.customer.phone}{acc.customer.role === "seller" ? " · 🏪 Seller mode চালু" : ""}
                  {acc.customer.district ? ` · ${acc.customer.district}` : ""}
                </div>
              </div>
              <button className="chip" onClick={logout}>Logout</button>
            </div>
            <div className="field" style={{ marginTop: 12 }}><label>নাম</label>
              <input value={acc.customer.name}
                onChange={(e) => setAcc({ ...acc, customer: { ...acc.customer, name: e.target.value } })} /></div>
            <div className="field"><label>জেলা</label>
              <DistrictSelect value={acc.customer.district || "ঢাকা"}
                onChange={(v, id) => setAcc({ ...acc, customer: { ...acc.customer, district: v, district_id: id || 0 } })} /></div>
            <div className="field"><label>প্রধান ঠিকানা</label>
              <textarea rows={2} value={acc.customer.address}
                onChange={(e) => setAcc({ ...acc, customer: { ...acc.customer, address: e.target.value } })} /></div>
            <button className="btn btn-soft" onClick={saveProfile}>Profile save করুন</button>
            {/* Become a Seller card lives on the Profile screen below this card */}
            <div style={{ display: "flex", gap: 14, justifyContent: "center", marginTop: 13 }}>
              <button className="link-btn" onClick={async () => {
                const cur = prompt("বর্তমান PIN দিন:"); if (!cur) return;
                const next = prompt("নতুন ৪ সংখ্যার PIN দিন:"); if (!next) return;
                const r = await fetch("/api/customers/me", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json", "x-customer-token": acc.token },
                  body: JSON.stringify({ current_pin: cur, new_pin: next }),
                });
                const d = await r.json().catch(() => ({}));
                flash(r.ok, r.ok ? "✔ PIN বদল হয়েছে!" : d.error || "PIN বদলানো যায়নি।");
              }}>PIN বদলান</button>
              <button className="link-btn" style={{ color: "#FF3B30" }} onClick={async () => {
                if (!confirm("Account মুছে ফেলবেন? দোকান থাকলে লুকিয়ে যাবে।")) return;
                const pin = prompt("নিশ্চিত করতে PIN দিন:"); if (!pin) return;
                const r = await fetch("/api/customers/me", {
                  method: "DELETE",
                  headers: { "Content-Type": "application/json", "x-customer-token": acc.token },
                  body: JSON.stringify({ pin }),
                });
                const d = await r.json().catch(() => ({}));
                if (r.ok) { localStorage.removeItem("bm_customer"); setAcc(null); flash(true, "Account মুছে ফেলা হয়েছে।"); }
                else flash(false, d.error || "মুছতে সমস্যা হয়েছে।");
              }}>Account মুছুন</button>
            </div>
          </div>

          <h2 className="section-title">📍 Saved ঠিকানা</h2>
          {addresses.map((a) => (
            <div key={a.id} className="card" style={{ padding: 12, marginBottom: 8, display: "flex", gap: 8, alignItems: "center" }}>
              <div style={{ flex: 1 }}>
                <b style={{ fontSize: 13.5 }}>{a.label}</b>
                <div style={{ color: "#636366", fontSize: 12.5 }}>{a.address} · {a.district}</div>
              </div>
              <button className="chip" style={{ color: "#FF3B30" }} onClick={async () => {
                await fetch(`/api/customers/addresses?id=${a.id}`,
                  { method: "DELETE", headers: { "x-customer-token": acc.token } });
                loadMe(acc.token);
              }}>মুছুন</button>
            </div>
          ))}
          <div className="card" style={{ padding: 12 }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div className="field"><label>নাম (বাসা/অফিস)</label>
                <input value={newAddr.label} onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })} /></div>
              <div className="field"><label>জেলা</label>
                <DistrictSelect value={newAddr.district} onChange={(v) => setNewAddr({ ...newAddr, district: v })} /></div>
            </div>
            <div className="field"><label>ঠিকানা</label>
              <input placeholder="বাসা/হোল্ডিং, রোড, এলাকা" value={newAddr.address}
                onChange={(e) => setNewAddr({ ...newAddr, address: e.target.value })} /></div>
            <button className="btn btn-soft" onClick={addAddress}>＋ ঠিকানা যোগ করুন</button>
          </div>

          <h2 className="section-title">🤝 আমার দামাদামি {myOffers.filter((o) => o.status === "countered" || o.status === "accepted").length > 0 &&
            <span className="pill pill-gold">{bn(myOffers.filter((o) => o.status === "countered" || o.status === "accepted").length)}টি উত্তরের অপেক্ষায়</span>}</h2>
          {myOffers.length === 0
            ? <EmptyState icon="🤝" title="এখনো দামাদামি করেননি" sub="পণ্যের page থেকে 'দামাদামি করুন' চাপলেই এখানে অবস্থা দেখা যাবে।" />
            : <div style={{ display: "grid", gap: 9 }}>
                {myOffers.map((o) => (
                  <div key={o.id} className="card" style={{ padding: 12 }}>
                    <div style={{ display: "flex", gap: 9, alignItems: "center" }}>
                      <ShopLogo name={o.store_name} logo={o.store_logo_url} color={o.store_color} size={38} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <b style={{ fontSize: 14 }}>{o.product_name}</b>
                        <div style={{ color: "#636366", fontSize: 12.5, fontWeight: 600 }}>
                          {o.store_name} · {o.store_area}, {o.store_district}
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>
                          দাম {taka(o.list_price)} → এখন <span style={{ color: "#007AFF" }}>{taka(o.current_price)}</span>
                          <span className="pill pill-gray" style={{ marginLeft: 6 }}>{OFFER_STATUS_BN[o.status] || o.status}</span>
                        </div>
                        {o.seller_message && <div style={{ fontSize: 12.5, color: "#636366", marginTop: 3 }}>🏪 {o.seller_message}</div>}
                      </div>
                    </div>
                    {o.status === "accepted" && (
                      <button className="btn btn-primary btn-sm" style={{ marginTop: 10 }} onClick={() => buyAtOffer(o)}>
                        🛒 {taka(o.current_price)} দামে অর্ডার করুন
                      </button>
                    )}
                    {o.status === "countered" && o.last_by === "seller" && (
                      <div style={{ display: "flex", gap: 7, marginTop: 10, flexWrap: "wrap", alignItems: "center" }}>
                        <button className="btn btn-primary btn-sm" onClick={() => offerAct(o, "accept_counter")}>
                          ✔ মেনে নিন {taka(o.current_price)}</button>
                        <input inputMode="numeric" placeholder="আবার দাম বলুন" value={counterBack[o.id] || ""}
                          onChange={(e) => setCounterBack({ ...counterBack, [o.id]: toAsciiDigits(e.target.value).replace(/[^\d]/g, "") })}
                          style={{ width: 115, border: "1px solid #D1D1D6", borderRadius: 10, padding: "7px 9px", fontSize: 13, fontWeight: 700 }} />
                        <button className="btn btn-soft btn-sm" onClick={() => offerAct(o, "counter_back")}>💬 পাঠান</button>
                        <button className="btn btn-danger btn-sm" style={{ width: 64, flex: "0 0 auto" }} onClick={() => offerAct(o, "withdraw")}>বাদ দিন</button>
                      </div>
                    )}
                    {o.status === "pending" && (
                      <button className="btn btn-soft btn-sm" style={{ marginTop: 10 }} onClick={() => offerAct(o, "withdraw")}>দামাদামি বাদ দিন</button>
                    )}
                  </div>
                ))}
              </div>}

          <h2 className="section-title">🛒 আমার অর্ডারের ইতিহাস</h2>
          {orders.length === 0
            ? <EmptyState icon="🛒" title="এখনো কোনো অর্ডার নেই" sub="অর্ডার করলেই এখানে status সহ দেখা যাবে।" />
            : <div style={{ display: "grid", gap: 9 }}>
                {orders.map((o) => <OrderRow key={o.id} o={o} onStatus={onCancelOrder} flash={flash} />)}
              </div>}
        </>
      )}

      <div className="card" style={{ marginTop: 16 }}>
        <b style={{ fontSize: 15.5 }}>🔎 অর্ডার tracking (account ছাড়া)</b>
        <p style={{ color: "#636366", fontSize: 12.5, margin: "5px 0 11px" }}>
          অর্ডারের সময় পাওয়া code (যেমন BM-ABC123) আর মোবাইল নম্বর দিন।
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <div className="field"><label>Order code</label>
            <input placeholder="BM-XXXXXX" value={track.order_code}
              onChange={(e) => setTrack({ ...track, order_code: e.target.value.toUpperCase() })} /></div>
          <div className="field"><label>মোবাইল নম্বর</label>
            <input placeholder="01XXXXXXXXX" inputMode="tel" value={track.phone}
              onChange={(e) => setTrack({ ...track, phone: cleanPhoneInput(e.target.value) })} /></div>
        </div>
        <button className="btn btn-primary" onClick={trackOrder}>অর্ডারের অবস্থা দেখুন</button>
        {tracked && <div style={{ marginTop: 12 }}><OrderRow o={tracked} /></div>}
      </div>
    </div>
  );
}

const POLICY_PAGES: Record<string, { title: string; body: string[] }> = {
  privacy: {
    title: "🔒 Privacy Policy (গোপনীয়তা)",
    body: [
      "BazarMap BD আপনার যেসব তথ্য নেয়: নাম, মোবাইল/WhatsApp নম্বর, জেলা ও ডেলিভারির ঠিকানা, অর্ডারের তথ্য। Seller হলে দোকানের তথ্য, Facebook Page link, bKash/Nagad নম্বর।",
      "মোবাইল নম্বর ব্যবহার হয় login, অর্ডার নিশ্চিত করা ও ডেলিভারির যোগাযোগের জন্য। আপনার নম্বর অন্য কোনো কোম্পানির কাছে বিক্রি করা হয় না।",
      "NID/Passport (শুধু Verified Pro-র জন্য, সম্পূর্ণ optional): পুরো নম্বর সংরক্ষণ করা হয় না — শুধু গোপন hash ও শেষ ৪ সংখ্যা admin যাচাইয়ের জন্য থাকে। ডকুমেন্টের ছবি দিলে তা শুধু admin দেখতে পান এবং যাচাই শেষে মুছে ফেলা যায়।",
      "PIN গোপন hash আকারে থাকে, কেউ আপনার আসল PIN দেখতে পায় না।",
      "Account মুছে ফেললে আপনার ব্যক্তিগত তথ্য মুছে যায়; সম্পন্ন অর্ডারের হিসাব seller-এর প্রয়োজনে থাকতে পারে।",
      "কোনো প্রশ্ন থাকলে Help/Contact থেকে WhatsApp-এ যোগাযোগ করুন।",
    ],
  },
  terms: {
    title: "📜 Terms of Service (শর্তাবলী)",
    body: [
      "BazarMap BD একটি marketplace — দোকান ও পণ্য seller-দের, ডেলিভারি ও পণ্যের মানের দায়িত্ব seller-এর। BazarMap BD ক্রেতা ও seller-কে সংযুক্ত করে।",
      "একজন ব্যক্তির একটাই account (মোবাইল নম্বর + PIN)। একই account দিয়ে কেনাকাটা ও দোকান — দুটোই করা যায়।",
      "Seller-কে আসল তথ্য দিতে হবে। দোকানের নাম Facebook Page অথবা Trade License-এর নামের সাথে মিলতে হবে। ভুয়া তথ্য বা প্রতারণা করলে দোকান/account বন্ধ করা হতে পারে।",
      "পেমেন্ট মূলত Cash on Delivery (COD) — পণ্য হাতে পেয়ে টাকা দিন। কোনো seller অগ্রিম ডেলিভারি চার্জ চাইলে অর্ডারের আগেই তা জানানো হবে।",
      "Subscription plan (Featured ৳299/মাস, Pro ৳499/মাস) bKash-এ payment করে admin activation-এর মাধ্যমে চালু হয়। মেয়াদ শেষ হলে দোকান Free plan-এ ফিরে যায়। বিক্রিতে কোনো commission নেওয়া হয় না।",
      "নিষিদ্ধ পণ্য (আইনবিরুদ্ধ, ভেজাল, চোরাই) বিক্রি করা যাবে না।",
    ],
  },
  returns: {
    title: "↩️ Return / Refund Policy",
    body: [
      "প্রতিটি পণ্যের page-এ ওই দোকানের return policy লেখা থাকে (যেমন ৭ দিন)। কেনার আগে দেখে নিন।",
      "ভুল/নষ্ট পণ্য পেলে ডেলিভারির সময়ই কুরিয়ারকে জানান এবং seller-কে WhatsApp করুন — ছবি পাঠালে দ্রুত সমাধান হয়।",
      "Return গ্রহণ হলে seller পণ্য বদলে দিবেন অথবা টাকা ফেরত দিবেন (bKash/Nagad-এ)। ডেলিভারি চার্জ ফেরত seller-এর policy অনুযায়ী।",
      "Seller সমাধান না দিলে Help/Contact থেকে BazarMap BD admin-কে order code সহ জানান — আমরা যাচাই করে ব্যবস্থা নিবো, প্রয়োজনে দোকান বন্ধ করা হবে।",
      "ব্যবহৃত/ক্ষতিগ্রস্ত পণ্য (ক্রেতার কারণে) return নাও হতে পারে। খাবার ও ব্যক্তিগত যত্নের পণ্যে স্বাস্থ্যগত কারণে return সীমিত হতে পারে।",
    ],
  },
  about: {
    title: "ℹ️ About BazarMap BD",
    body: [
      "BazarMap BD — বাংলাদেশের ৬৪ জেলার দোকান এক map-এ। আসল দোকান, Facebook Page-এর দোকান আর virtual দোকান — সবাই map-এ নিজের নাম ও logo নিয়ে থাকতে পারে।",
      "ক্রেতা map বা feed থেকে দোকান খুঁজে সরাসরি shop page-এ গিয়ে পণ্য দেখে Cash on Delivery-তে অর্ডার করতে পারেন, অথবা WhatsApp-এ কথা বলতে পারেন।",
      "Seller-দের জন্য Free দোকান, চাইলে Featured/Pro subscription। বিক্রিতে কোনো commission নেই।",
      "আমাদের লক্ষ্য: ছোট দোকান ও Facebook seller-দের পুরো বাংলাদেশের ক্রেতার কাছে পৌঁছে দেওয়া।",
    ],
  },
};

function SettingsScreen({ flash, goAdd, goMine, goLogin, onAuthChange }: {
  flash: (ok: boolean, t: string) => void; goAdd: () => void; goMine: () => void;
  goLogin: () => void; onAuthChange: () => void;
}) {
  const [page, setPage] = useState<string>("list");
  const acc = savedCustomer();
  const [profile, setProfile] = useState<any>(acc?.customer || {});
  const [addresses, setAddresses] = useState<any[]>([]);
  const [newAddr, setNewAddr] = useState({ label: "বাসা", district: "ঢাকা", address: "" });
  const [pins, setPins] = useState({ cur: "", next: "", next2: "" });
  const [delPin, setDelPin] = useState("");
  const [lang, setLang] = useState(() => { try { return localStorage.getItem("bm_lang") || "bn"; } catch { return "bn"; } });
  const [shopStatus, setShopStatus] = useState("");
  useEffect(() => {
    const a = savedCustomer();
    if (!a) return;
    fetch("/api/customers/me", { headers: { "x-customer-token": a.token } })
      .then((r) => r.json()).then((d) => {
        if (d.customer) setProfile(d.customer);
        setAddresses(d.addresses || []);
        const st = (d.stores || [])[0];
        setShopStatus(!st ? "" : st.verification_status === "verified" ? "✔ দোকান live"
          : st.verification_status === "name_mismatch" ? "⚠️ নাম মিলছে না"
          : st.verification_status === "rejected" ? "❌ Verification rejected" : "⏳ Verification pending");
      }).catch(() => {});
  }, []);
  const needLogin = (what: string) => { flash(false, `${what} login করে করুন।`); goLogin(); };
  async function saveProfile(patch: any = {}) {
    const a = savedCustomer(); if (!a) return needLogin("Profile বদলাতে");
    const body = { ...profile, ...patch };
    const r = await fetch("/api/customers/me", {
      method: "PATCH", headers: { "Content-Type": "application/json", "x-customer-token": a.token },
      body: JSON.stringify(body),
    });
    const d = await r.json().catch(() => ({}));
    if (r.ok) {
      setProfile(d.customer);
      localStorage.setItem("bm_customer", JSON.stringify({ ...a, customer: d.customer }));
      flash(true, "✔ Save হয়েছে!");
    } else flash(false, d.error || "Save করা যায়নি।");
  }
  const Row = ({ icon, title, sub, onClick, danger }: any) => (
    <button className="settings-row" onClick={onClick}>
      <span className="settings-ic">{icon}</span>
      <span style={{ flex: 1, textAlign: "left" }}>
        <b style={{ display: "block", fontSize: 14.5, color: danger ? "#FF3B30" : "#111" }}>{title}</b>
        {sub && <span style={{ color: "#8E8E93", fontSize: 12, fontWeight: 600 }}>{sub}</span>}
      </span><span style={{ color: "#C7C7CC", fontWeight: 800 }}>›</span>
    </button>
  );
  const Back = () => (
    <button className="link-btn" style={{ marginBottom: 10 }} onClick={() => setPage("list")}>‹ Settings</button>
  );

  if (POLICY_PAGES[page]) {
    const p = POLICY_PAGES[page];
    return (
      <div>
        <Back />
        <h2 className="section-title" style={{ fontSize: 19 }}>{p.title}</h2>
        <div className="card" style={{ fontSize: 14, lineHeight: 1.7, color: "#3A3A3C" }}>
          {p.body.map((t, i) => <p key={i} style={{ margin: i ? "11px 0 0" : 0 }}>{t}</p>)}
        </div>
      </div>
    );
  }
  if (page === "profile") {
    if (!acc) return <div><Back /><EmptyState icon="👤" title="Login করুন" sub="Profile বদলাতে login লাগবে।" /></div>;
    return (
      <div>
        <Back />
        <h2 className="section-title" style={{ fontSize: 19 }}>✏️ Edit Profile</h2>
        <div className="card">
          <ImageField label="Profile ছবি" value={profile.photo_url || ""} maxDim={320}
            onChange={(v) => { setProfile({ ...profile, photo_url: v }); saveProfile({ photo_url: v }); }} />
          <div className="field"><label>নাম</label>
            <input value={profile.name || ""} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></div>
          <div className="field"><label>মোবাইল (login ID — বদলানো যায় না)</label>
            <input value={profile.phone || ""} disabled /></div>
          <div className="field"><label>জেলা</label>
            <DistrictSelect value={profile.district || "ঢাকা"}
              onChange={(v, id) => setProfile({ ...profile, district: v, district_id: id || 0 })} /></div>
          <div className="field"><label>প্রধান ঠিকানা</label>
            <textarea rows={2} value={profile.address || ""}
              onChange={(e) => setProfile({ ...profile, address: e.target.value })} /></div>
          <button className="btn btn-primary" onClick={() => saveProfile()}>Save করুন</button>
        </div>
      </div>
    );
  }
  if (page === "addresses") {
    if (!acc) return <div><Back /><EmptyState icon="📍" title="Login করুন" sub="ঠিকানা save করতে login লাগবে।" /></div>;
    return (
      <div>
        <Back />
        <h2 className="section-title" style={{ fontSize: 19 }}>📍 Saved ঠিকানা</h2>
        {addresses.map((a) => (
          <div key={a.id} className="card" style={{ padding: 12, marginBottom: 8, display: "flex", gap: 8, alignItems: "center" }}>
            <div style={{ flex: 1 }}><b style={{ fontSize: 13.5 }}>{a.label}</b>
              <div style={{ color: "#636366", fontSize: 12.5 }}>{a.address} · {a.district}</div></div>
            <button className="chip" style={{ color: "#FF3B30" }} onClick={async () => {
              await fetch(`/api/customers/addresses?id=${a.id}`,
                { method: "DELETE", headers: { "x-customer-token": acc.token } });
              setAddresses(addresses.filter((x) => x.id !== a.id));
            }}>মুছুন</button>
          </div>
        ))}
        <div className="card" style={{ padding: 12 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div className="field"><label>নাম (বাসা/অফিস)</label>
              <input value={newAddr.label} onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })} /></div>
            <div className="field"><label>জেলা</label>
              <DistrictSelect value={newAddr.district} onChange={(v) => setNewAddr({ ...newAddr, district: v })} /></div>
          </div>
          <div className="field"><label>ঠিকানা</label>
            <input placeholder="বাসা/হোল্ডিং, রোড, এলাকা" value={newAddr.address}
              onChange={(e) => setNewAddr({ ...newAddr, address: e.target.value })} /></div>
          <button className="btn btn-soft" onClick={async () => {
            const r = await fetch("/api/customers/addresses", {
              method: "POST", headers: { "Content-Type": "application/json", "x-customer-token": acc.token },
              body: JSON.stringify(newAddr),
            });
            const d = await r.json().catch(() => ({}));
            if (r.ok) { flash(true, "✔ ঠিকানা যোগ হয়েছে!"); setAddresses([...addresses, d.address || { ...newAddr, id: Date.now() }]); setNewAddr({ label: "বাসা", district: "ঢাকা", address: "" }); }
            else flash(false, d.error || "ঠিকানা যোগ করা যায়নি।");
          }}>＋ ঠিকানা যোগ করুন</button>
        </div>
      </div>
    );
  }
  if (page === "pin") {
    if (!acc) return <div><Back /><EmptyState icon="🔑" title="Login করুন" sub="PIN বদলাতে login লাগবে।" /></div>;
    return (
      <div>
        <Back />
        <h2 className="section-title" style={{ fontSize: 19 }}>🔑 PIN বদলান</h2>
        <div className="card">
          <div className="field"><label style={{ textAlign: "center" }}>বর্তমান PIN</label>
            <PinBoxes value={pins.cur} idPrefix="curpin" onChange={(v) => setPins({ ...pins, cur: v })} /></div>
          <div className="field"><label style={{ textAlign: "center" }}>নতুন PIN</label>
            <PinBoxes value={pins.next} idPrefix="newpin" onChange={(v) => setPins({ ...pins, next: v })} /></div>
          <div className="field"><label style={{ textAlign: "center" }}>নতুন PIN আবার দিন</label>
            <PinBoxes value={pins.next2} idPrefix="newpin2" onChange={(v) => setPins({ ...pins, next2: v })} /></div>
          <button className="btn btn-primary" onClick={async () => {
            if (pins.next.length !== 4) { flash(false, "নতুন PIN ৪ সংখ্যার হতে হবে"); return; }
            if (pins.next !== pins.next2) { flash(false, "দুইবার দেওয়া নতুন PIN মিলছে না"); return; }
            const r = await fetch("/api/customers/me", {
              method: "PATCH", headers: { "Content-Type": "application/json", "x-customer-token": acc.token },
              body: JSON.stringify({ current_pin: pins.cur, new_pin: pins.next }),
            });
            const d = await r.json().catch(() => ({}));
            if (r.ok) { flash(true, "✔ PIN বদল হয়েছে!"); setPins({ cur: "", next: "", next2: "" }); setPage("list"); }
            else flash(false, d.error || "PIN বদলানো যায়নি।");
          }}>PIN বদলান</button>
        </div>
      </div>
    );
  }
  if (page === "delete") {
    if (!acc) return <div><Back /><EmptyState icon="🗑️" title="Login করুন" sub="Account মুছতে login লাগবে।" /></div>;
    return (
      <div>
        <Back />
        <h2 className="section-title" style={{ fontSize: 19 }}>🗑️ Account মুছুন</h2>
        <div className="card">
          <p style={{ fontSize: 13.5, color: "#636366", lineHeight: 1.65, marginTop: 0 }}>
            Account মুছলে আপনার তথ্য, ঠিকানা ও পছন্দের তালিকা মুছে যাবে। দোকান থাকলে তা লুকিয়ে যাবে।
            নিশ্চিত করতে আপনার PIN দিন।
          </p>
          <div className="field"><label style={{ textAlign: "center" }}>আপনার PIN</label>
            <PinBoxes value={delPin} idPrefix="delpin" onChange={setDelPin} /></div>
          <button className="btn btn-danger" onClick={async () => {
            if (!confirm("সত্যিই account মুছে ফেলবেন?")) return;
            const r = await fetch("/api/customers/me", {
              method: "DELETE", headers: { "Content-Type": "application/json", "x-customer-token": acc.token },
              body: JSON.stringify({ pin: delPin }),
            });
            const d = await r.json().catch(() => ({}));
            if (r.ok) { localStorage.removeItem("bm_customer"); flash(true, "Account মুছে ফেলা হয়েছে।"); onAuthChange(); goLogin(); }
            else flash(false, d.error || "মুছতে সমস্যা হয়েছে।");
          }}>Account মুছে ফেলুন</button>
        </div>
      </div>
    );
  }
  const isSeller = acc?.customer.role === "seller";
  return (
    <div>
      <h2 className="section-title" style={{ fontSize: 20, marginTop: 2 }}>⚙️ Settings</h2>
      <div className="settings-group">
        <Row icon="🏪" title={isSeller ? "আমার দোকান (Seller Dashboard)" : "Become a Seller — দোকান খুলতে চান?"}
          sub={isSeller ? (shopStatus || "পণ্য, অর্ডার, stats") : "Free দোকান খুলুন, commission নেই"}
          onClick={() => !acc ? needLogin("দোকান খুলতে") : isSeller ? goMine() : goAdd()} />
        <Row icon="✏️" title="Edit Profile" sub={acc ? `${profile.name || ""} · ${profile.district || ""}` : "Login করুন"}
          onClick={() => acc ? setPage("profile") : needLogin("Profile বদলাতে")} />
        <Row icon="📍" title="Saved ঠিকানা" sub="ডেলিভারির ঠিকানা"
          onClick={() => acc ? setPage("addresses") : needLogin("ঠিকানা দেখতে")} />
        <Row icon="🔑" title="PIN বদলান" sub="Login PIN পরিবর্তন"
          onClick={() => acc ? setPage("pin") : needLogin("PIN বদলাতে")} />
      </div>
      <div className="settings-group">
        <div className="settings-row" style={{ cursor: "default" }}>
          <span className="settings-ic">🔔</span>
          <span style={{ flex: 1, textAlign: "left" }}>
            <b style={{ display: "block", fontSize: 14.5 }}>Order updates</b>
            <span style={{ color: "#8E8E93", fontSize: 12, fontWeight: 600 }}>অর্ডারের খবর WhatsApp-এ পাবেন</span>
          </span>
          <button className={`switch ${profile.notify_orders !== false && acc ? "on" : ""}`} aria-label="Order updates"
            onClick={() => {
              if (!acc) return needLogin("Notification বদলাতে");
              const next = !(profile.notify_orders !== false);
              setProfile({ ...profile, notify_orders: next });
              saveProfile({ notify_orders: next });
            }}><span /></button>
        </div>
        <div className="settings-row" style={{ cursor: "default" }}>
          <span className="settings-ic">🌐</span>
          <span style={{ flex: 1, textAlign: "left" }}>
            <b style={{ display: "block", fontSize: 14.5 }}>Language / ভাষা</b>
            <span style={{ color: "#8E8E93", fontSize: 12, fontWeight: 600 }}>
              {lang === "bn" ? "বাংলা (default)" : "English পছন্দ save আছে — interface এখন বাংলায়"}
            </span>
          </span>
          <div className="seg" style={{ width: 132, flex: "0 0 auto" }}>
            <button className={lang === "bn" ? "active" : ""} onClick={() => { setLang("bn"); try { localStorage.setItem("bm_lang", "bn"); } catch {} }}>বাংলা</button>
            <button className={lang === "en" ? "active" : ""} onClick={() => { setLang("en"); try { localStorage.setItem("bm_lang", "en"); } catch {} flash(true, "English preference save হয়েছে — পুরো English interface শীঘ্রই আসছে।"); }}>English</button>
          </div>
        </div>
      </div>
      <div className="settings-group">
        <Row icon="🔒" title="Privacy Policy" sub="আপনার তথ্য কিভাবে ব্যবহার হয়" onClick={() => setPage("privacy")} />
        <Row icon="📜" title="Terms of Service" sub="ব্যবহারের শর্তাবলী" onClick={() => setPage("terms")} />
        <Row icon="↩️" title="Return / Refund" sub="ফেরত ও টাকা ফেরতের নিয়ম" onClick={() => setPage("returns")} />
        <Row icon="💬" title="Help / Contact" sub="WhatsApp-এ সাহায্য নিন"
          onClick={() => window.open(`https://wa.me/${OWNER_WHATSAPP}?text=${encodeURIComponent("আসসালামু আলাইকুম, BazarMap BD নিয়ে সাহায্য দরকার।")}`, "_blank")} />
        <Row icon="ℹ️" title="About BazarMap BD" sub="আমাদের সম্পর্কে" onClick={() => setPage("about")} />
      </div>
      <div className="settings-group">
        {acc
          ? <Row icon="🚪" title="Logout" sub={profile.phone || ""} onClick={async () => {
              fetch("/api/customers/logout", { method: "POST", headers: { "x-customer-token": acc.token } }).catch(() => {});
              localStorage.removeItem("bm_customer"); flash(true, "Logout হয়েছে।"); onAuthChange(); goLogin();
            }} />
          : <Row icon="👤" title="Login / Account খুলুন" sub="একটাই account — কেনা ও বিক্রি দুটোই" onClick={goLogin} />}
        {acc && <Row icon="🗑️" title="Delete Account" sub="Account ও তথ্য মুছে ফেলুন" danger onClick={() => setPage("delete")} />}
      </div>
      <p style={{ textAlign: "center", color: "#AEAEB2", fontSize: 12.5, fontWeight: 600 }}>
        BazarMap BD · Version 1.0.0
      </p>
    </div>
  );
}

function More({ flash, favStores, favProducts, onToggleFav, onSelectStore, onSelectProduct, pickDistrict, districtCounts, districtRows, goAdd, goGuest, goMine }: {
  flash: (ok: boolean, t: string) => void;
  favStores: Set<number>; favProducts: Set<number>;
  onToggleFav: (type: "store" | "product", id: number) => void;
  onSelectStore: (s: Store) => void; onSelectProduct: (p: Product) => void;
  pickDistrict: (d: string) => void; districtCounts: Record<string, number>; districtRows: any[];
  goAdd: () => void; goGuest: () => void; goMine: () => void;
}) {
  const [section, setSection] = useState<"account" | "fav" | "orders" | "plans" | "settings">("account");
  const [favData, setFavData] = useState<{ stores: Store[]; products: Product[] }>({ stores: [], products: [] });
  const [followedStores, setFollowedStores] = useState<Store[]>([]);
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [adminKey, setAdminKey] = useState("");
  const [showAdmin, setShowAdmin] = useState(false);
  const [authTick, setAuthTick] = useState(0);
  const loggedIn = !!savedCustomer();
  const isSeller = savedCustomer()?.customer.role === "seller";
  const [myStoreStatus, setMyStoreStatus] = useState("");
  useEffect(() => {
    if (!savedCustomer() || savedCustomer()!.customer.role !== "seller") { setMyStoreStatus(""); return; }
    fetch("/api/stores?mine=1", { headers: authHeaders() }).then((r) => r.json()).then((d) => {
      const st = (d.stores || [])[0];
      setMyStoreStatus(!st ? "" : st.verification_status === "verified" ? "✔ দোকান live"
        : st.verification_status === "name_mismatch" ? "⚠️ নাম মিলছে না — ঠিক করুন"
        : st.verification_status === "rejected" ? "❌ Verification rejected"
        : "⏳ Verification pending");
    }).catch(() => {});
  }, [authTick]);
  const [admin, setAdmin] = useState<any>(null);

  async function loadFav() {
    const r = await fetch("/api/favorites", { headers: authHeaders() });
    const d = await r.json().catch(() => ({}));
    setFavData({ stores: d.stores || [], products: d.products || [] });
    const rf = await fetch("/api/follows", { headers: authHeaders() });
    const df = await rf.json().catch(() => ({}));
    setFollowedStores(df.stores || []);
  }
  async function loadOrders() {
    const r = await fetch("/api/orders", { headers: authHeaders() });
    const d = await r.json().catch(() => ({}));
    setMyOrders(d.orders || []);
  }
  useEffect(() => {
    if (!savedCustomer()) { setFavData({ stores: [], products: [] }); setFollowedStores([]); setMyOrders([]); return; }
    loadFav(); loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [favStores, favProducts, authTick]);

  async function cancelOrder(o: Order) {
    const r = await fetch(`/api/orders/${o.id}`, {
      method: "PATCH",
      headers: authHeaders(true),
      body: JSON.stringify({ status: "cancelled" }),
    });
    if (r.ok) { flash(true, "অর্ডার বাতিল হয়েছে।"); loadOrders(); }
    else flash(false, "বাতিল করা যায়নি।");
  }

  async function loadAdmin() {
    const r = await fetch("/api/admin", { headers: { "x-admin-key": adminKey } });
    if (!r.ok) { flash(false, "Admin key ঠিক নয়।"); return; }
    setAdmin(await r.json());
  }
  async function act(id: number, action: string) {
    await fetch("/api/admin", {
      method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
      body: JSON.stringify({ store_id: id, action }),
    });
    loadAdmin();
  }

  const plans = [
    { name: "Free", price: 0, features: ["Map-এ logo + দোকানের নাম", "Shop page, অর্ডার, WhatsApp button", "৩০টি পর্যন্ত পণ্য", "Seller dashboard ও রিভিউ", "কোনো commission নেই"], hot: false },
    { name: "Featured", price: 299, features: ["Map, Home ও Search-এ Free দোকানের আগে", "⭐ Featured badge", "১০০টি পর্যন্ত পণ্য", "Free-র সব সুবিধা", "Level 2 Verified Pro লাগবে (NID/Passport)"], hot: true },
    { name: "Pro Shop", price: 499, features: ["সবার সবার আগে — Featured-এরও উপরে", "👑 Pro badge + Verified Pro", "সীমাহীন পণ্য", "Featured-এর সব সুবিধা", "Priority support"], hot: false },
  ];

  return (
    <div className="pad">
      <h1 className="large-title">Account</h1>
      {loggedIn && isSeller && (
        <button className="store-strip" onClick={goMine}>
          <span className="avatar" style={{ width: 42, height: 42, borderRadius: 13, background: "#111", fontSize: 19 }}>🏪</span>
          <span style={{ flex: 1, textAlign: "left" }}>
            <b style={{ display: "block", fontSize: 14.5 }}>আমার দোকান (Seller Dashboard)</b>
            <span style={{ color: "#8E8E93", fontSize: 12, fontWeight: 600 }}>পণ্য, অর্ডার, stats{myStoreStatus ? ` · ${myStoreStatus}` : ""}</span>
          </span><span>›</span>
        </button>
      )}
      {loggedIn && (
        <div className="seg" style={{ marginBottom: 14 }}>
          <button className={section === "account" ? "active" : ""} onClick={() => setSection("account")}>👤 Account</button>
          <button className={section === "fav" ? "active" : ""} onClick={() => setSection("fav")}>♥ পছন্দের</button>
          <button className={section === "orders" ? "active" : ""} onClick={() => setSection("orders")}>🛒 আমার অর্ডার</button>
          <button className={section === "plans" ? "active" : ""} onClick={() => setSection("plans")}>Seller Plan</button>
          <button className={section === "settings" ? "active" : ""} onClick={() => setSection("settings")}>⚙️ Settings</button>
        </div>
      )}

      {section !== "settings" && (!loggedIn || section === "account") && (<>
        <CustomerAccount flash={flash} onCancelOrder={cancelOrder} goAdd={goAdd} goGuest={goGuest} goMine={goMine} onAuthChange={() => setAuthTick((t) => t + 1)} />
        <button className="seller-card" onClick={() => !loggedIn ? window.scrollTo({ top: 0, behavior: "smooth" }) : isSeller ? goMine() : goAdd()}>
          <span style={{ fontSize: 30 }}>🏪</span>
          <span style={{ flex: 1 }}>
            <b style={{ display: "block", fontSize: 16.5 }}>
              {isSeller ? "আমার দোকান (Seller Dashboard)" : "Become a Seller — দোকান খুলুন"}
            </b>
            <span style={{ fontSize: 12.5, opacity: .88, fontWeight: 600 }}>
              {isSeller ? (myStoreStatus || "পণ্য, অর্ডার, stats, plan upgrade")
                : loggedIn ? "Free দোকান · map-এ নাম ও logo · কোনো commission নেই"
                : "আগে account খুলুন, তারপর একই account-এ দোকান"}
            </span>
          </span><span style={{ fontSize: 20, fontWeight: 800 }}>›</span>
        </button>
        <div className="settings-group">
          <button className="settings-row" onClick={() => { setSection("settings"); window.scrollTo({ top: 0 }); }}>
            <span className="settings-ic">⚙️</span>
            <span style={{ flex: 1, textAlign: "left" }}>
              <b style={{ display: "block", fontSize: 14.5 }}>Settings</b>
              <span style={{ color: "#8E8E93", fontSize: 12, fontWeight: 600 }}>Profile, PIN, notification, privacy, help</span>
            </span><span style={{ color: "#C7C7CC", fontWeight: 800 }}>›</span>
          </button>
        </div>
      </>)}
      {section === "settings" && (
        <SettingsScreen flash={flash} goAdd={goAdd} goMine={goMine}
          goLogin={() => { setSection("account"); window.scrollTo({ top: 0 }); }}
          onAuthChange={() => setAuthTick((t) => t + 1)} />
      )}

      {loggedIn && section === "fav" && followedStores.length > 0 && (
        <>
          <h2 className="section-title">👥 Follow করা দোকান</h2>
          <StoreList stores={followedStores} loading={false} onSelect={onSelectStore}
            favIds={favStores} onFav={(id) => onToggleFav("store", id)} />
        </>
      )}
      {loggedIn && section === "fav" && (
        favData.stores.length === 0 && favData.products.length === 0 && followedStores.length === 0
          ? <EmptyState icon="♡" title="পছন্দের তালিকা খালি" sub="দোকান বা পণ্যের ♥ button-এ click করলেই এখানে জমা হবে।" />
          : <>
              {favData.stores.length > 0 && (
                <>
                  <h2 className="section-title">পছন্দের দোকান</h2>
                  <StoreList stores={favData.stores} loading={false} onSelect={onSelectStore}
                    favIds={favStores} onFav={(id) => onToggleFav("store", id)} />
                </>
              )}
              {favData.products.length > 0 && (
                <>
                  <h2 className="section-title">পছন্দের পণ্য</h2>
                  <div className="prod-grid">
                    {favData.products.map((p) => (
                      <ProductCard key={p.id} p={p} onTap={onSelectProduct}
                        fav={favProducts.has(p.id)} onFav={(y) => onToggleFav("product", y.id)} />
                    ))}
                  </div>
                </>
              )}
            </>
      )}

      {loggedIn && section === "orders" && (
        myOrders.length === 0
          ? <EmptyState icon="🛒" title="এখনো কোনো অর্ডার করেননি" sub="পণ্যে click করে 'অর্ডার করুন' দিলেই অর্ডার এখানে দেখা যাবে।" />
          : <div style={{ display: "grid", gap: 9 }}>
              {myOrders.map((o) => <OrderRow key={o.id} o={o} onStatus={cancelOrder} flash={flash} />)}
            </div>
      )}

      {loggedIn && section === "plans" && (
        <>
          {plans.map((p) => (
            <div key={p.name} className={`price-card ${p.hot ? "featured" : ""}`}>
              {p.hot && <span className="pill pill-gold" style={{ position: "absolute", top: 14, right: 14 }}>⭐ জনপ্রিয়</span>}
              <b style={{ fontSize: 16.5 }}>{p.name}</b>
              <div style={{ fontSize: 25, fontWeight: 800, margin: "4px 0" }}>
                {p.price === 0 ? "Free" : <>{taka(p.price)}<span style={{ fontSize: 15, color: "#8E8E93" }}>/মাস</span></>}
              </div>
              {p.features.map((f) => <div key={f} style={{ padding: "3px 0", color: "#3A3A3C", fontSize: 14 }}><span className="check">✔</span>{f}</div>)}
              {p.price > 0 && (
                <a className="btn btn-wa" style={{ display: "flex", marginTop: 12 }}
                   href={`https://wa.me/${OWNER_WHATSAPP}?text=${encodeURIComponent(`আসসালামু আলাইকুম, BazarMap BD-তে ${p.name} plan (${p.price} টাকা/মাস) নিতে চাই। bKash নম্বর দিন।`)}`}
                   target="_blank" rel="noreferrer">💬 WhatsApp-এ upgrade করুন</a>
              )}
            </div>
          ))}
          <div className="card" style={{ marginTop: 4 }}>
            <h3 style={{ marginTop: 0, fontSize: 16 }}>💳 Payment কিভাবে করবেন</h3>
            <p style={{ color: "#3A3A3C", margin: 0, fontSize: 14, lineHeight: 1.65 }}>
              ১. Dashboard থেকে <b>Upgrade</b> request পাঠান অথবা WhatsApp করুন।<br />
              ২. Admin bKash নম্বর দিবেন — সেখানে plan-এর টাকা পাঠিয়ে screenshot পাঠান।<br />
              ৩. Admin plan activate করলেই ৩০ দিনের জন্য সুবিধা চালু। মেয়াদ শেষ হলে
              নিজে থেকেই Free plan-এ ফিরে যাবে, আবার payment করলেই renew হবে।<br />
              <b>বিক্রিতে কোনো commission নেই</b> — শুধু মাসিক subscription।
            </p>
          </div>
          <div className="card" style={{ marginTop: 4 }}>
            <h3 style={{ marginTop: 0, fontSize: 16 }}>✔ Verified badge মানে কী?</h3>
            <p style={{ color: "#3A3A3C", margin: 0, fontSize: 14, lineHeight: 1.55 }}>
              Verified দোকান মানে BazarMap team দোকানটির তথ্য যাচাই করেছে। ক্রেতারা নিশ্চিন্তে কেনাকাটা করতে পারেন।
              কোনো দোকানে সমস্যা দেখলে shop page থেকে report করুন।
            </p>
          </div>
        </>
      )}

      {!showAdmin && (
        <div style={{ textAlign: "center", marginTop: 22 }}>
          <button className="link-btn" style={{ color: "#AEAEB2", fontSize: 12 }} onClick={() => setShowAdmin(true)}>Admin login</button>
        </div>
      )}
      {showAdmin && (
      <div className="card" style={{ marginTop: 14 }}>
        <h3 style={{ marginTop: 0, fontSize: 16 }}>Admin</h3>
        <div className="field"><input type="password" placeholder="Admin key" value={adminKey} onChange={(e) => setAdminKey(e.target.value)} /></div>
        <button className="btn btn-soft" onClick={loadAdmin}>Dashboard দেখুন</button>
        {admin && (
          <div style={{ marginTop: 14 }}>
            <div className="dash-stats">
              <div className="dash-stat"><b>{bn(admin.stats.stores)}</b><span>🏪 মোট দোকান</span></div>
              <div className="dash-stat"><b>{bn(admin.stats.real_stores)}</b><span>✅ আসল দোকান</span></div>
              <div className="dash-stat"><b>{bn(admin.stats.products)}</b><span>🛍️ পণ্য</span></div>
              <div className="dash-stat"><b>{bn(admin.stats.orders)}</b><span>🛒 অর্ডার ({bn(admin.stats.new_orders)} নতুন)</span></div>
              <div className="dash-stat"><b>{bn(admin.stats.views)}</b><span>👀 মোট view</span></div>
              <div className="dash-stat"><b>{bn(admin.stats.wa_clicks)}</b><span>💬 WhatsApp click</span></div>
              <div className="dash-stat"><b>{bn(admin.stats.reports)}</b><span>🚩 Report</span></div>
              <div className="dash-stat"><b>{bn(admin.stats.reviews)}</b><span>⭐ রিভিউ</span></div>
            </div>
            <div className="card" style={{ background: "#F2F2F7", boxShadow: "none", padding: 12, marginTop: 12 }}>
              <b style={{ fontSize: 14 }}>🔑 Customer/Seller PIN reset</b>
              <p style={{ fontSize: 12, color: "#636366", margin: "5px 0 9px" }}>
                WhatsApp-এ যাচাই করে user-এর নম্বরে নতুন PIN বসান।
              </p>
              <button className="btn btn-soft btn-sm" onClick={async () => {
                const phone = prompt("User-এর মোবাইল নম্বর (01XXXXXXXXX):"); if (!phone) return;
                const pin = prompt("নতুন ৪ সংখ্যার PIN:"); if (!pin) return;
                const r = await fetch("/api/admin", {
                  method: "POST",
                  headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
                  body: JSON.stringify({ action: "reset_pin", phone, pin }),
                });
                const d = await r.json().catch(() => ({}));
                flash(r.ok, r.ok ? "✔ PIN reset হয়েছে — user-কে নতুন PIN জানান" : d.error || "Reset করা যায়নি");
              }}>PIN reset করুন</button>
            </div>
            {admin.district_counts?.length > 0 && (
              <>
                <h3 style={{ fontSize: 14.5, margin: "14px 0 8px" }}>জেলা অনুযায়ী দোকান</h3>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {admin.district_counts.map((d: any) => (
                    <span key={d.district} className="pill pill-blue">{d.district} · {bn(d.stores)}টি</span>
                  ))}
                </div>
              </>
            )}
            {admin.stores.filter((s: any) => (s.verification_status === "pending" || s.verification_status === "name_mismatch") && !s.is_demo).length > 0 && (
              <>
                <h3 style={{ fontSize: 14.5, margin: "16px 0 8px" }}>
                  🛡️ Verification queue ({bn(admin.stores.filter((s: any) => (s.verification_status === "pending" || s.verification_status === "name_mismatch") && !s.is_demo).length)}টি pending)
                </h3>
                <div style={{ display: "grid", gap: 10 }}>
                  {admin.stores.filter((s: any) => (s.verification_status === "pending" || s.verification_status === "name_mismatch") && !s.is_demo).map((s: any) => (
                    <div key={s.id} className="card" style={{ background: "#FFF9E8", boxShadow: "none", padding: 12 }}>
                      <b>{s.name}</b>
                      <div style={{ color: "#636366", fontSize: 12.5, fontWeight: 600, lineHeight: 1.6, marginTop: 4 }}>
                        {s.area}, {s.district} · WhatsApp {s.whatsapp} · bKash/Nagad {s.bkash || "—"}<br />
                        {s.verify_path === "trade"
                          ? <>📄 Trade License: {s.trade_license || "(ছবি দেওয়া)"}</>
                          : <>📘 Facebook Page · claimed {bn(s.fb_followers)} followers</>}
                        <br />
                        <span style={{ display: "inline-block", marginTop: 4, padding: "7px 10px", borderRadius: 10,
                          background: s.name_match === false ? "#FFECEC" : "#E6F7EC", color: s.name_match === false ? "#B00020" : "#14632E" }}>
                          🏪 দোকান: <b>{s.name}</b> &nbsp;vs&nbsp; {s.verify_path === "trade" ? "📄 License" : "📘 Page"}: <b>{s.verify_path === "trade" ? (s.trade_name || "—") : (s.fb_page_name || "—")}</b>
                          {" "}· {s.name_match === false ? "✕ নাম মিলছে না" : "✔ নাম মিলেছে"}
                        </span>
                        {s.doc_last4 && <><br />⭐ Level 2 আবেদন: {s.doc_type === "passport" ? "Passport" : "NID"} · {s.verify_name} · শেষ ৪: ****{s.doc_last4}{s.doc_verified ? " · ✔ verified" : ""}</>}
                        {s.facebook && <><br /><a href={s.facebook} target="_blank" rel="noreferrer">{s.facebook}</a></>}
                        <br />Agreement: {s.agreement ? "✔ সম্মত" : "✕ নাই"}
                      </div>
                      {s.trade_photo && (
                        <div style={{ marginTop: 9 }}>
                          <img src={s.trade_photo} alt="Trade License" style={{ maxWidth: "100%", borderRadius: 12 }} />
                          <button className="chip" style={{ marginTop: 7 }} onClick={() => act(s.id, "delete_trade_photo")}>
                            যাচাই শেষে ছবি মুছুন
                          </button>
                        </div>
                      )}
                      {s.doc_photo && (
                        <div style={{ marginTop: 9 }}>
                          <img src={s.doc_photo} alt="ডকুমেন্ট" style={{ maxWidth: "100%", borderRadius: 12 }} />
                          <button className="chip" style={{ marginTop: 7 }} onClick={() => act(s.id, "delete_doc_photo")}>
                            যাচাই শেষে ছবি মুছুন
                          </button>
                        </div>
                      )}
                      <div style={{ display: "flex", gap: 7, marginTop: 10 }}>
                        {s.name_match === false ? (
                          <button className="btn btn-sm" style={{ background: "#FFF3D6", color: "#8A6100" }} onClick={() => {
                            const reason = prompt("নাম না মিললেও approve করবেন? কারণ লিখুন (যেমন: বাংলা বনাম English বানান):");
                            if (reason) fetch("/api/admin", {
                              method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
                              body: JSON.stringify({ store_id: s.id, action: "approve_verify_override", reason }),
                            }).then(async (r) => { const d = await r.json().catch(() => ({})); flash(r.ok, r.ok ? "✔ Override approve হয়েছে" : d.error || "Approve করা যায়নি"); loadAdmin(); });
                          }}>⚠️ Override approve (কারণসহ)</button>
                        ) : (
                          <button className="btn btn-wa btn-sm" onClick={() => act(s.id, "approve_verify")}>✔ Level 1 Approve — live করুন</button>
                        )}
                        {s.doc_last4 && !s.doc_verified && (
                          <button className="btn btn-primary btn-sm" onClick={() => act(s.id, "approve_doc")}>⭐ Level 2 Doc Approve</button>
                        )}
                        <button className="btn btn-danger btn-sm" onClick={() => {
                          const reason = prompt("Reject-এর কারণ লিখুন (seller দেখতে পাবেন):", "তথ্য যাচাই করা যায়নি");
                          if (reason !== null) {
                            fetch("/api/admin", {
                              method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
                              body: JSON.stringify({ store_id: s.id, action: "reject_verify", reason }),
                            }).then(loadAdmin);
                          }
                        }}>✕ Reject</button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
            {admin.stores.filter((s: any) => s.plan_requested).length > 0 && (
              <>
                <h3 style={{ fontSize: 14.5, margin: "16px 0 8px" }}>💎 Plan upgrade request</h3>
                <div style={{ display: "grid", gap: 10 }}>
                  {admin.stores.filter((s: any) => s.plan_requested).map((s: any) => (
                    <div key={s.id} className="card" style={{ background: "#EEF6FF", boxShadow: "none", padding: 12 }}>
                      <b>{s.name}</b> — <b>{PLAN_INFO[s.plan_requested]?.name}</b> ({taka(PLAN_INFO[s.plan_requested]?.price || 0)}/মাস)
                      <div style={{ color: "#636366", fontSize: 12.5, fontWeight: 600, marginTop: 4 }}>
                        WhatsApp {s.whatsapp} · {s.doc_verified ? "⭐ Level 2 verified" : "⚠️ Level 2 verified নয় — আগে NID/Passport যাচাই করুন"}
                        {" "}· bKash payment পেলেই activate করুন
                      </div>
                      <div style={{ display: "flex", gap: 7, marginTop: 9, flexWrap: "wrap" }}>
                        <button className="btn btn-wa btn-sm" onClick={async () => {
                          const r = await fetch("/api/admin", {
                            method: "POST", headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
                            body: JSON.stringify({ store_id: s.id, action: "activate_plan", plan: s.plan_requested, days: 30 }),
                          });
                          const d = await r.json().catch(() => ({}));
                          flash(r.ok, r.ok ? "✔ Plan activate হয়েছে (৩০ দিন)" : d.error || "Activate করা যায়নি"); loadAdmin();
                        }}>✔ Payment পেয়েছি — ৩০ দিন activate</button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
            {admin.stores.filter((s: any) => s.plan && s.plan !== "free").length > 0 && (
              <div style={{ marginTop: 14, display: "flex", gap: 6, flexWrap: "wrap" }}>
                {admin.stores.filter((s: any) => s.plan && s.plan !== "free").map((s: any) => (
                  <span key={s.id} className="pill pill-gold">
                    💎 {s.name} · {PLAN_INFO[s.plan]?.name} · শেষ {s.plan_expires_at ? new Date(s.plan_expires_at).toLocaleDateString("bn-BD") : "—"}
                    <button style={{ border: 0, background: "none", fontWeight: 800, cursor: "pointer", color: "#B00020" }}
                      onClick={() => act(s.id, "cancel_plan")}>✕</button>
                  </span>
                ))}
              </div>
            )}
            {admin.stores.filter((s: any) => s.pending_name).length > 0 && (
              <>
                <h3 style={{ fontSize: 14.5, margin: "16px 0 8px" }}>✏️ নাম বদলের আবেদন</h3>
                <div style={{ display: "grid", gap: 10 }}>
                  {admin.stores.filter((s: any) => s.pending_name).map((s: any) => (
                    <div key={s.id} className="card" style={{ background: "#FFF9E8", boxShadow: "none", padding: 12 }}>
                      <b>{s.name}</b> → <b>{s.pending_name}</b>
                      <div style={{ color: "#636366", fontSize: 12.5, fontWeight: 600, marginTop: 4 }}>
                        {s.verify_path === "trade" ? `License: ${s.trade_name || "—"}` : `Page: ${s.fb_page_name || "—"}`} · নতুন নাম মিলছে না বলেই approval লাগছে
                      </div>
                      <div style={{ display: "flex", gap: 7, marginTop: 9 }}>
                        <button className="btn btn-wa btn-sm" onClick={() => act(s.id, "approve_rename")}>✔ নাম বদল approve</button>
                        <button className="btn btn-danger btn-sm" onClick={() => act(s.id, "reject_rename")}>✕ Reject</button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
            <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
              {admin.stores.map((s: any) => (
                <div key={s.id} style={{ borderTop: ".5px solid #E5E5EA", paddingTop: 10 }}>
                  <b>{s.name}</b>
                  <div style={{ color: "#8E8E93", fontSize: 12.5, fontWeight: 600 }}>
                    {s.area}, {s.district} · {bn(s.product_count)} পণ্য · {bn(s.order_count)} অর্ডার · 👀 {bn(s.views)} · 💬 {bn(s.wa_clicks)} · {bn(s.report_count)} report
                    {s.hidden ? " · লুকানো" : ""}{s.verified ? " · ✔" : ""}{s.featured ? " · ⭐" : ""} · verification: {s.verification_status}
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
          </div>
        )}
      </div>

      )}
      <p style={{ textAlign: "center", color: "#AEAEB2", fontSize: 13, marginTop: 18 }}>
        BazarMap BD · ৬৪ জেলা · Map © OpenStreetMap contributors
      </p>
    </div>
  );
}
