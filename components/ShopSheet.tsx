"use client";
import { useEffect, useState } from "react";
import { Store, Product, Review, bn, taka, TYPE_BN, CAT_BN, waLink, isOpenNow, stars, track } from "@/lib/ui";
import { ProductCard, HeartBtn, SkeletonCards } from "@/components/Widgets";

export default function ShopSheet({ store, onClose, onOpenProduct, onOpenStore, favStoreIds, favProductIds, onToggleFav }: {
  store: Store; onClose: () => void;
  onOpenProduct: (p: Product) => void;
  onOpenStore: (s: Store) => void;
  favStoreIds: Set<number>; favProductIds: Set<number>;
  onToggleFav: (type: "store" | "product", id: number) => void;
}) {
  const [full, setFull] = useState(false);
  const [tab, setTab] = useState<"products" | "about" | "reviews">("products");
  const [products, setProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [rev, setRev] = useState({ author: "", rating: 5, text: "" });
  const [related, setRelated] = useState<Store[]>([]);
  const [liveStore, setLiveStore] = useState<Store>(store);

  useEffect(() => {
    setLoading(true); setFull(false); setTab("products"); setLiveStore(store);
    track(store.id, "view");
    fetch(`/api/stores/${store.id}`).then((r) => r.json()).then((d) => {
      if (d.store) setLiveStore({ ...store, ...d.store });
      setProducts(d.products || []); setReviews(d.reviews || []);
      setRelated(d.related || []); setLoading(false);
    }).catch(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.id]);
  const st = liveStore;

  const open = isOpenNow();
  const gradient = `linear-gradient(135deg, ${store.color}, ${store.color}99)`;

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

  return (
    <div className="sheet-wrap" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} style={full ? { maxHeight: "96dvh" } : undefined}>
        <div className="handle" />
        <div className="cover" style={{ background: st.cover_url ? undefined : gradient, height: full ? 132 : 96 }}>
          {st.cover_url && <img src={st.cover_url} alt="" className="cover-img" />}
          <span style={{ position: "absolute", top: 12, right: 12, display: "flex", gap: 7 }}>
            <HeartBtn active={favStoreIds.has(st.id)} onClick={() => onToggleFav("store", st.id)} />
            <button onClick={onClose} aria-label="বন্ধ করুন" className="close-btn">✕</button>
          </span>
          {st.featured && <span className="pill pill-gold" style={{ position: "absolute", top: 12, left: 12 }}>⭐ Featured</span>}
        </div>
        <div style={{ padding: "0 14px 8px" }}>
          <div className="shop-head">
            <div className="shop-logo" style={{ background: gradient, overflow: "hidden", padding: 0 }}>
              {st.logo_url ? <img src={st.logo_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : st.name.trim()[0]}
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="shop-name">
                {st.name} {st.verified && <span style={{ color: "#007AFF" }} title="Verified">✔</span>}
              </div>
              <div className="shop-sub">
                {st.area}, {st.district} · {CAT_BN[st.category] || st.category}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "12px 0" }}>
            <span className={`pill ${open ? "pill-green" : "pill-red"}`}>{open ? "● এখন খোলা" : "● এখন বন্ধ"}</span>
            <span className="pill pill-blue">{TYPE_BN[st.type]}</span>
            {st.is_demo && <span className="pill pill-gold">ডেমো দোকান</span>}
            {st.verified && <span className="pill pill-blue">✔ Verified</span>}
          </div>

          <div className="stat-tiles">
            <div className="stat"><b>★ {bn(st.rating || "—")}</b><span>{bn(reviews.length)}টি রিভিউ</span></div>
            <div className="stat"><b>{bn(products.length)}টি</b><span>পণ্য</span></div>
            <div className="stat"><b style={{ fontSize: 12.5 }}>{st.hours}</b><span>খোলার সময়</span></div>
          </div>

          <div className="quick">
            <a href={waLink(st)} target="_blank" rel="noreferrer" onClick={() => track(st.id, "whatsapp")}><span className="qic" style={{ background: "#25D366" }}>💬</span>WhatsApp</a>
            <a href={`tel:+${st.whatsapp}`} onClick={() => track(st.id, "call")}><span className="qic" style={{ background: "#007AFF" }}>📞</span>কল</a>
            {st.facebook && <a href={st.facebook} target="_blank" rel="noreferrer"><span className="qic" style={{ background: "#1877F2" }}>f</span>Facebook</a>}
            <a href={`https://www.google.com/maps/dir/?api=1&destination=${st.lat},${st.lng}`} target="_blank" rel="noreferrer"><span className="qic" style={{ background: "#FF9500" }}>🧭</span>Direction</a>
          </div>

          {msg && <div className="notice notice-ok">{msg}</div>}

          {!full ? (
            <>
              {products.length > 0 && (
                <>
                  <h3 style={{ margin: "12px 0 9px", fontSize: 16 }}>জনপ্রিয় পণ্য</h3>
                  <div className="prod-grid">
                    {products.slice(0, 2).map((p) => <ProductCard key={p.id} p={p} onTap={onOpenProduct} fav={favProductIds.has(p.id)} onFav={(y) => onToggleFav("product", y.id)} />)}
                  </div>
                </>
              )}
              <button className="btn btn-primary" style={{ margin: "14px 0 6px" }} onClick={() => setFull(true)}>দোকান খুলুন →</button>
            </>
          ) : (
            <>
              <div className="seg" style={{ margin: "12px 0" }}>
                <button className={tab === "products" ? "active" : ""} onClick={() => setTab("products")}>পণ্য</button>
                <button className={tab === "about" ? "active" : ""} onClick={() => setTab("about")}>সম্পর্কে</button>
                <button className={tab === "reviews" ? "active" : ""} onClick={() => setTab("reviews")}>রিভিউ</button>
              </div>

              {tab === "products" && (
                loading ? <SkeletonCards n={2} /> :
                products.length === 0 ? <div className="empty">এখনো কোনো পণ্য যোগ করা হয়নি।<br />WhatsApp-এ message করে জিজ্ঞেস করুন।</div> :
                <div className="prod-grid">{products.map((p) => <ProductCard key={p.id} p={p} onTap={onOpenProduct} fav={favProductIds.has(p.id)} onFav={(y) => onToggleFav("product", y.id)} />)}</div>
              )}

              {tab === "about" && (
                <div className="group">
                  <div className="group-row"><span>বিবরণ</span><b style={{ textAlign: "right", maxWidth: "65%" }}>{st.description || "—"}</b></div>
                  <div className="group-row"><span>ঠিকানা / এলাকা</span><b>{st.area}, {st.district}</b></div>
                  <div className="group-row"><span>দোকানের ধরন</span><b>{TYPE_BN[st.type]}{st.type === "virtual" ? " (আনুমানিক এলাকা)" : ""}</b></div>
                  <div className="group-row"><span>ডেলিভারি এলাকা</span><b>{st.delivery_area || "সারাদেশ"}</b></div>
                  <div className="group-row"><span>🚚 কুরিয়ার (একই জেলা)</span><b>{taka(st.delivery_same ?? 60)} · ১–২ দিন</b></div>
                  <div className="group-row"><span>🚚 কুরিয়ার (অন্য জেলা)</span><b>{taka(st.delivery_other ?? 120)} · ২–৪ দিন</b></div>
                  <div className="group-row"><span>🛵 নিজস্ব ডেলিভারি</span><b>একই জেলায়</b></div>
                  <div className="group-row"><span>🏪 পিকআপ</span><b>দোকান থেকে ফ্রি</b></div>
                  {(st.free_above ?? 1000) > 0 && (
                    <div className="group-row"><span>🎁 ফ্রি ডেলিভারি</span><b>{taka(st.free_above ?? 1000)}+ অর্ডারে</b></div>
                  )}
                  <div className="group-row"><span>💵 পেমেন্ট</span><b>COD — পণ্য হাতে পেয়ে টাকা{st.advance_required ? " (ডেলিভারি চার্জ অগ্রিম লাগতে পারে)" : ""}</b></div>
                  <div className="group-row"><span>খোলার সময়</span><b>{st.hours}</b></div>
                  <div className="group-row"><span>সমস্যা দেখলে</span><button onClick={report} style={{ border: 0, background: "none", color: "#FF3B30", fontWeight: 700 }}>Report করুন</button></div>
                </div>
              )}

              {tab === "reviews" && (
                <div>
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
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 14 }}>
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
                        <div className="avatar" style={{ background: `linear-gradient(135deg, ${r.color}, ${r.color}88)`, overflow: "hidden", padding: 0 }}>
                          {r.logo_url ? <img src={r.logo_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : r.name.trim()[0]}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 800, fontSize: 14, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {r.name} {r.verified && <span style={{ color: "#007AFF" }}>✔</span>}
                          </div>
                          <div style={{ color: "#8E8E93", fontSize: 12, fontWeight: 600 }}>
                            {r.area}, {r.district} · {CAT_BN[r.category] || r.category} · {bn(r.product_count)}টি পণ্য
                          </div>
                          <div style={{ display: "flex", gap: 5, marginTop: 5 }}>
                            <span className="pill pill-gold">★ {bn(r.rating || "—")}</span>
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
              <div style={{ height: 16 }} />
            </>
          )}
        </div>

        <div className="actionbar">
          <a href={`tel:+${st.whatsapp}`} onClick={() => track(st.id, "call")} className="btn btn-soft" style={{ width: 48, flex: "0 0 auto" }}>📞</a>
          <a href={waLink(st)} target="_blank" rel="noreferrer" onClick={() => track(st.id, "whatsapp")} className="btn btn-wa" style={{ flex: 1 }}>💬 WhatsApp-এ Message করুন</a>
        </div>
      </div>
    </div>
  );
}
