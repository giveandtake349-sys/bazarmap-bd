"use client";
import { useEffect, useMemo, useState } from "react";
import {
  Store, Product, Review, bn, taka, TYPE_BN, CAT_BN, waLink, isOpenNow, isLiveNow,
  stars, track, fmtTime12, DAY_BN, authHeaders,
} from "@/lib/ui";
import { ProductCard, HeartBtn, SkeletonCards, ShopLogo, EmptyState } from "@/components/Widgets";

// Storefront = the shop's product page. Tapping a shop name/logo anywhere
// opens THIS directly — no intermediate preview card.
export default function ShopSheet({ store, onClose, onOpenProduct, onOpenStore, favStoreIds, favProductIds, onToggleFav, followedIds, onToggleFollow, flash }: {
  store: Store; onClose: () => void;
  onOpenProduct: (p: Product) => void;
  onOpenStore: (s: Store) => void;
  favStoreIds: Set<number>; favProductIds: Set<number>;
  onToggleFav: (type: "store" | "product", id: number) => void;
  followedIds?: Set<number>;
  onToggleFollow?: (id: number) => void;
  flash?: (ok: boolean, t: string) => void;
}) {
  const [tab, setTab] = useState<string>("all"); // all | category | offers | reviews | about
  const [products, setProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [rev, setRev] = useState({ author: "", rating: 5, text: "" });
  const [related, setRelated] = useState<Store[]>([]);
  const [liveStore, setLiveStore] = useState<Store>(store);
  const [shopQuery, setShopQuery] = useState("");
  const [sort, setSort] = useState("popular");
  const [followingLocal, setFollowingLocal] = useState(false);
  const [followers, setFollowers] = useState(store.follower_count || 0);

  useEffect(() => {
    setLoading(true); setTab("all"); setLiveStore(store); setShopQuery("");
    setFollowers(store.follower_count || 0);
    track(store.id, "view");
    fetch(`/api/stores/${store.id}`, { headers: authHeaders() }).then((r) => r.json()).then((d) => {
      if (d.store) { setLiveStore({ ...store, ...d.store }); setFollowers(d.store.follower_count ?? d.stats?.followers ?? 0); }
      setProducts(d.products || []); setReviews(d.reviews || []);
      setRelated(d.related || []); setLoading(false);
    }).catch(() => setLoading(false));
    if (!followedIds) {
      fetch("/api/follows", { headers: authHeaders() }).then((r) => r.json())
        .then((d) => setFollowingLocal((d.store_ids || []).includes(store.id))).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.id]);
  const st = liveStore;
  const following = followedIds ? followedIds.has(st.id) : followingLocal;
  const open = isOpenNow(st);
  const live = isLiveNow(st);
  const gradient = `linear-gradient(135deg, ${st.color}, ${st.color}99)`;

  async function toggleFollow() {
    if (onToggleFollow) { onToggleFollow(st.id); setFollowers((n) => Math.max(0, n + (following ? -1 : 1))); return; }
    const r = await fetch("/api/follows", {
      method: "POST", headers: authHeaders(true), body: JSON.stringify({ store_id: st.id }),
    });
    const d = await r.json().catch(() => ({}));
    if (r.ok) { setFollowingLocal(d.following); setFollowers(d.follower_count ?? followers); }
  }

  async function submitReview() {
    const r = await fetch("/api/reviews", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ store_id: store.id, ...rev }),
    });
    if (r.ok) {
      setReviews([{ id: Date.now(), author: rev.author || "ক্রেতা", rating: rev.rating, text: rev.text, created_at: "" }, ...reviews]);
      setRev({ author: "", rating: 5, text: "" }); setMsg("রিভিউ দেওয়ার জন্য ধন্যবাদ!");
    } else setMsg("রিভিউ দেওয়া যায়নি, আবার চেষ্টা করুন।");
  }

  async function report() {
    if (!confirm("এই দোকানটি report করবেন?")) return;
    await fetch("/api/reports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ store_id: store.id, reason: "user report" }) });
    setMsg("Report পাঠানো হয়েছে। ধন্যবাদ।");
  }

  const shopCats = useMemo(() =>
    [...new Set(products.map((p) => p.category).filter(Boolean))], [products]);
  const shown = useMemo(() => {
    let list = products.filter((p) =>
      (tab === "all" || tab === "reviews" || tab === "about" ? true
        : tab === "offers" ? !!(p.old_price && p.old_price > p.price)
        : p.category === tab) &&
      (!shopQuery.trim() || `${p.name} ${p.brand || ""} ${p.tags || ""}`.toLowerCase().includes(shopQuery.trim().toLowerCase())));
    if (sort === "price_low") list = [...list].sort((a, b) => a.price - b.price);
    else if (sort === "price_high") list = [...list].sort((a, b) => b.price - a.price);
    else if (sort === "new") list = [...list].sort((a, b) => b.id - a.id);
    else list = [...list].sort((a, b) => (b.sold_count || 0) - (a.sold_count || 0));
    return list;
  }, [products, tab, shopQuery, sort]);

  const openDays = String(st.open_days ?? "0,1,2,3,4,5,6").split(",").map((x) => parseInt(x));
  const daysLabel = openDays.length >= 7 ? "প্রতিদিন" : openDays.map((d) => DAY_BN[d]).join(", ");

  return (
    <div className="shop-page">
      {/* Sticky shop header: logo + shop name always visible */}
      <div className="shop-topbar">
        <button className="close-btn" onClick={onClose} aria-label="ফিরে যান">←</button>
        <ShopLogo name={st.name} logo={st.logo_url} color={st.color} size={36} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontWeight: 800, fontSize: 14.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {st.name} {(st.doc_verified || st.verified) && <span style={{ color: "#007AFF" }}>✔</span>}
          </span>
          <span style={{ fontSize: 11.5, fontWeight: 700, color: live ? "#DC2626" : open ? "#16A34A" : "#8E8E93" }}>
            {live ? "● LIVE বিক্রি হচ্ছে" : open ? "● এখন খোলা" : "● এখন বন্ধ"} · {st.area}, {st.district}
          </span>
        </span>
        <button className="close-btn" aria-label="Share" onClick={async () => {
          const text = `${st.name} — ${st.area}, ${st.district} | BazarMap BD ${location.href}`;
          try {
            if (navigator.share) await navigator.share({ title: st.name, text, url: location.href });
            else { await navigator.clipboard.writeText(text); flash?.(true, "🔗 Link copy হয়েছে!"); }
          } catch { /* cancelled */ }
        }}>↗</button>
        <HeartBtn active={favStoreIds.has(st.id)} onClick={() => onToggleFav("store", st.id)} />
      </div>

      <div className="shop-scroll">
        <div className="shop-cover" style={{ background: st.cover_url ? undefined : gradient }}>
          {st.cover_url && <img src={st.cover_url} alt="" />}
          <span style={{ position: "absolute", top: 12, left: 14, display: "flex", gap: 6 }}>
            {live && <span className="pill" style={{ background: "#DC2626", color: "#fff" }}>● LIVE</span>}
            {st.featured && <span className="pill pill-gold">⭐ Featured</span>}
            {st.is_demo && <span className="pill pill-gold">ডেমো দোকান</span>}
          </span>
        </div>

        <div style={{ padding: "0 14px" }}>
          <div className="shop-head" style={{ paddingTop: 12 }}>
            <ShopLogo name={st.name} logo={st.logo_url} color={st.color} size={62} radius={19} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="shop-name">
                {st.name} {(st.doc_verified || st.verified) && <span style={{ color: "#007AFF" }} title="Verified">✔</span>}
              </div>
              <div className="shop-sub">
                {st.area}, {st.district} · {CAT_BN[st.category] || st.category} · {TYPE_BN[st.type]}
              </div>
              <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 6 }}>
                <span className={`pill ${live ? "pill-red" : open ? "pill-green" : "pill-red"}`}>
                  {live ? "● LIVE" : open ? "● এখন খোলা" : "● এখন বন্ধ"}
                </span>
                {st.doc_verified
                  ? <span className="pill pill-blue">⭐ Verified Pro</span>
                  : st.verified && <span className="pill pill-blue">✔ Verified</span>}
                <span className="pill pill-gray">👥 {bn(followers)} follower</span>
              </div>
            </div>
          </div>

          {st.announcement && <div className="announce">📣 {st.announcement}</div>}
          {msg && <div className="notice notice-ok" style={{ marginTop: 11 }}>{msg}</div>}

          <div className="stat-tiles" style={{ gridTemplateColumns: "repeat(4,1fr)", marginTop: 13 }}>
            <div className="stat"><b>{bn(products.length)}</b><span>পণ্য</span></div>
            <div className="stat"><b>★ {bn(st.rating || "—")}</b><span>{bn(reviews.length)} রিভিউ</span></div>
            <div className="stat"><b>{bn(st.sold_count || 0)}</b><span>বিক্রি হয়েছে</span></div>
            <div className="stat"><b style={{ fontSize: 12.5 }}>{fmtTime12(st.open_time)}–{fmtTime12(st.close_time)}</b><span>{daysLabel}</span></div>
          </div>

          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button className={`follow-btn ${following ? "following" : ""}`} onClick={toggleFollow}>
              {following ? "✔ Following" : "+ Follow দোকান"}
            </button>
            <a href={waLink(st)} target="_blank" rel="noreferrer" onClick={() => track(st.id, "whatsapp")}
              className="btn btn-wa" style={{ flex: 1 }}>💬 WhatsApp</a>
            <a href={`tel:+${st.whatsapp}`} onClick={() => track(st.id, "call")}
              className="btn btn-soft" style={{ width: 50, flex: "0 0 auto" }} aria-label="কল করুন">📞</a>
          </div>

          <div className="group" style={{ marginTop: 13 }}>
            <div className="group-row"><span>🚚 কুরিয়ার (একই জেলা)</span><b>{taka(st.delivery_same ?? 60)} · ১–২ দিন</b></div>
            <div className="group-row"><span>🚚 কুরিয়ার (অন্য জেলা)</span><b>{taka(st.delivery_other ?? 120)} · ২–৪ দিন</b></div>
            {(st.free_above ?? 1000) > 0 && (
              <div className="group-row"><span>🎁 ফ্রি ডেলিভারি</span><b>{taka(st.free_above ?? 1000)}+ অর্ডারে</b></div>
            )}
            <div className="group-row"><span>💵 পেমেন্ট</span>
              <b>COD — পণ্য হাতে পেয়ে টাকা{st.advance_required ? " (চার্জ অগ্রিম লাগতে পারে)" : ""}</b></div>
            <div className="group-row"><span>🕐 খোলার সময়</span>
              <b>{daysLabel} · {fmtTime12(st.open_time)} – {fmtTime12(st.close_time)}</b></div>
          </div>

          {/* Category tabs */}
          <div className="shop-tabs">
            <button className={`chip ${tab === "all" ? "active" : ""}`} onClick={() => setTab("all")}>সব পণ্য</button>
            {shopCats.map((c) => (
              <button key={c} className={`chip ${tab === c ? "active" : ""}`} onClick={() => setTab(c)}>
                {CAT_BN[c] || c}
              </button>
            ))}
            <button className={`chip ${tab === "offers" ? "active" : ""}`} onClick={() => setTab("offers")}>অফার 🔥</button>
            <button className={`chip ${tab === "reviews" ? "active" : ""}`} onClick={() => setTab("reviews")}>রিভিউ</button>
            <button className={`chip ${tab === "about" ? "active" : ""}`} onClick={() => setTab("about")}>সম্পর্কে</button>
          </div>

          {(tab === "all" || tab === "offers" || shopCats.includes(tab)) && (
            <>
              <div style={{ display: "flex", gap: 8, margin: "10px 0 12px" }}>
                <div className="searchbar" style={{ flex: 1, boxShadow: "0 1px 3px rgba(0,0,0,.06)", padding: "7px 11px" }}>
                  <span>🔍</span>
                  <input placeholder="এই দোকানে খুঁজুন…" value={shopQuery}
                    onChange={(e) => setShopQuery(e.target.value)} style={{ fontSize: 14 }} />
                  {shopQuery && <button onClick={() => setShopQuery("")} aria-label="মুছুন"
                    style={{ border: 0, background: "#E5E5EA", borderRadius: "50%", width: 22, height: 22, fontWeight: 800 }}>✕</button>}
                </div>
                <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort"
                  style={{ border: 0, background: "#fff", borderRadius: 12, padding: "0 9px", fontWeight: 700, fontSize: 12.5, boxShadow: "0 1px 3px rgba(0,0,0,.07)" }}>
                  <option value="popular">জনপ্রিয়</option>
                  <option value="price_low">কম দাম</option>
                  <option value="price_high">বেশি দাম</option>
                  <option value="new">নতুন আগে</option>
                </select>
              </div>
              {loading ? <SkeletonCards n={2} /> :
                shown.length === 0 ? (
                  <EmptyState icon="🛍️" title={shopQuery ? "এই নামে পণ্য নেই" : "এখনো কোনো পণ্য যোগ করা হয়নি"}
                    sub="WhatsApp-এ message করে জিজ্ঞেস করুন।" />
                ) : (
                  <div className="prod-grid">
                    {shown.map((p) => (
                      <ProductCard key={p.id} p={p} onTap={onOpenProduct}
                        fav={favProductIds.has(p.id)} onFav={(y) => onToggleFav("product", y.id)} />
                    ))}
                  </div>
                )}
            </>
          )}

          {tab === "reviews" && (
            <div style={{ marginTop: 10 }}>
              {reviews.length === 0 && <div className="empty">এখনো রিভিউ নেই। প্রথম রিভিউ দিন!</div>}
              {reviews.map((r) => (
                <div key={r.id} className="card" style={{ marginBottom: 9, display: "flex", gap: 10 }}>
                  <div className="avatar" style={{ background: gradient, width: 38, height: 38, fontSize: 16, borderRadius: 12 }}>{(r.author || "ক")[0]}</div>
                  <div>
                    <b>{r.author}</b> <span className="stars">{stars(r.rating)}</span>
                    <div style={{ color: "#3A3A3C", marginTop: 2 }}>{r.text}</div>
                  </div>
                </div>
              ))}
              <div className="card" style={{ marginTop: 12 }}>
                <h3 style={{ marginTop: 0, fontSize: 16 }}>রিভিউ দিন</h3>
                <div style={{ fontSize: 24, marginBottom: 8 }}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} onClick={() => setRev({ ...rev, rating: n })} style={{ border: 0, background: "none", fontSize: 24, color: n <= rev.rating ? "#FF9500" : "#D1D1D6", padding: 2 }}>★</button>
                  ))}
                </div>
                <div className="field"><input placeholder="আপনার নাম" value={rev.author} onChange={(e) => setRev({ ...rev, author: e.target.value })} /></div>
                <div className="field"><textarea placeholder="আপনার অভিজ্ঞতা লিখুন…" rows={3} value={rev.text} onChange={(e) => setRev({ ...rev, text: e.target.value })} /></div>
                <button className="btn btn-soft" onClick={submitReview}>রিভিউ পাঠান</button>
              </div>
            </div>
          )}

          {tab === "about" && (
            <div className="group" style={{ marginTop: 10 }}>
              <div className="group-row"><span>বিবরণ</span><b style={{ textAlign: "right", maxWidth: "65%" }}>{st.description || "—"}</b></div>
              <div className="group-row"><span>ঠিকানা / এলাকা</span><b>{st.area}, {st.district}</b></div>
              <div className="group-row"><span>দোকানের ধরন</span><b>{TYPE_BN[st.type]}{st.type === "virtual" ? " (আনুমানিক এলাকা)" : ""}</b></div>
              <div className="group-row"><span>ডেলিভারি এলাকা</span><b>{st.delivery_area || "সারাদেশ"}</b></div>
              <div className="group-row"><span>🛵 নিজস্ব ডেলিভারি</span><b>একই জেলায়</b></div>
              <div className="group-row"><span>🏪 পিকআপ</span><b>দোকান থেকে ফ্রি</b></div>
              {st.facebook && (
                <div className="group-row"><span>Facebook</span>
                  <a href={st.facebook} target="_blank" rel="noreferrer"><b>Page দেখুন ›</b></a></div>
              )}
              <div className="group-row"><span>Direction</span>
                <a href={`https://www.google.com/maps/dir/?api=1&destination=${st.lat},${st.lng}`} target="_blank" rel="noreferrer"><b>🧭 পথ দেখুন ›</b></a></div>
              <div className="group-row"><span>সমস্যা দেখলে</span>
                <button onClick={report} style={{ border: 0, background: "none", color: "#FF3B30", fontWeight: 700 }}>Report করুন</button></div>
            </div>
          )}

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 16 }}>
            <span className="pill pill-gray">👀 {bn(st.views || 0)} বার দেখা</span>
            <span className="pill pill-gray">🛒 {bn(st.order_count || 0)}টি অর্ডার</span>
            <span className="pill pill-gray">💬 {bn(st.wa_clicks || 0)} WhatsApp click</span>
          </div>

          {related.length > 0 && (
            <>
              <h3 className="section-title">কাছাকাছি / একই ধরনের দোকান</h3>
              <div style={{ display: "grid", gap: 9 }}>
                {related.map((r) => (
                  <div key={r.id} className="store-card" onClick={() => onOpenStore(r)}>
                    <ShopLogo name={r.name} logo={r.logo_url} color={r.color} size={48} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 800, fontSize: 14, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {r.name} {r.verified && <span style={{ color: "#007AFF" }}>✔</span>}
                      </div>
                      <div style={{ color: "#8E8E93", fontSize: 12, fontWeight: 600 }}>
                        {r.area}, {r.district} · {CAT_BN[r.category] || r.category} · {bn(r.product_count)}টি পণ্য
                      </div>
                      <div style={{ display: "flex", gap: 5, marginTop: 5 }}>
                        <span className="pill pill-gold">★ {bn(r.rating || "—")}</span>
                        {isLiveNow(r)
                          ? <span className="pill pill-red">● LIVE</span>
                          : isOpenNow(r) && <span className="pill pill-green">● খোলা</span>}
                        {r.featured && <span className="pill pill-gold">⭐ Featured</span>}
                        {r.is_demo && <span className="pill pill-gray">ডেমো</span>}
                      </div>
                    </div>
                    <div style={{ color: "#C7C7CC", fontSize: 18 }}>›</div>
                  </div>
                ))}
              </div>
            </>
          )}
          <div style={{ height: 18 }} />
        </div>
      </div>

      <div className="product-bottombar">
        <a href={`tel:+${st.whatsapp}`} onClick={() => track(st.id, "call")}
          className="btn btn-soft" style={{ width: 52, flex: "0 0 auto" }} aria-label="কল করুন">📞</a>
        <button className={`follow-btn ${following ? "following" : ""}`} onClick={toggleFollow}>
          {following ? "✔ Following" : "+ Follow"}
        </button>
        <a href={waLink(st)} target="_blank" rel="noreferrer" onClick={() => track(st.id, "whatsapp")}
          className="btn btn-wa" style={{ flex: 1.2 }}>💬 WhatsApp-এ Message করুন</a>
      </div>
    </div>
  );
}
