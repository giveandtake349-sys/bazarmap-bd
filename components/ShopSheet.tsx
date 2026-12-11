"use client";
import { useEffect, useState } from "react";
import { Store, Product, Review, bn, taka, TYPE_BN, CAT_BN, waLink, isOpenNow, stars } from "@/lib/ui";

export default function ShopSheet({ store, onClose }: { store: Store; onClose: () => void }) {
  const [full, setFull] = useState(false);
  const [tab, setTab] = useState<"products" | "about" | "reviews">("products");
  const [products, setProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [rev, setRev] = useState({ author: "", rating: 5, text: "" });

  useEffect(() => {
    fetch(`/api/stores/${store.id}`).then((r) => r.json()).then((d) => {
      setProducts(d.products || []); setReviews(d.reviews || []); setLoading(false);
    }).catch(() => setLoading(false));
  }, [store.id]);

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
        <div className="cover" style={{ background: gradient, height: full ? 132 : 96 }}>
          <button onClick={onClose} aria-label="বন্ধ করুন" style={{ position: "absolute", top: 12, right: 12, width: 30, height: 30, borderRadius: "50%", border: 0, background: "rgba(255,255,255,.92)", fontSize: 16, fontWeight: 800 }}>✕</button>
          {store.featured && <span className="pill pill-gold" style={{ position: "absolute", top: 12, left: 12 }}>⭐ Featured</span>}
        </div>
        <div style={{ padding: "0 14px 8px" }}>
          <div className="shop-head">
            <div className="shop-logo" style={{ background: gradient }}>{store.name.trim()[0]}</div>
            <div style={{ minWidth: 0 }}>
              <div className="shop-name">
                {store.name} {store.verified && <span style={{ color: "#007AFF" }} title="Verified">✔</span>}
              </div>
              <div className="shop-sub">
                {store.area}, {store.district} · {CAT_BN[store.category] || store.category}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "12px 0" }}>
            <span className={`pill ${open ? "pill-green" : "pill-red"}`}>{open ? "● এখন খোলা" : "● এখন বন্ধ"}</span>
            <span className="pill pill-blue">{TYPE_BN[store.type]}</span>
            {store.is_demo && <span className="pill pill-gold">ডেমো দোকান</span>}
            {store.verified && <span className="pill pill-blue">✔ Verified</span>}
          </div>

          <div className="stat-tiles">
            <div className="stat"><b>★ {bn(store.rating || "—")}</b><span>{bn(reviews.length)}টি রিভিউ</span></div>
            <div className="stat"><b>{bn(products.length)}টি</b><span>পণ্য</span></div>
            <div className="stat"><b style={{ fontSize: 12.5 }}>{store.hours}</b><span>খোলার সময়</span></div>
          </div>

          <div className="quick">
            <a href={waLink(store)} target="_blank" rel="noreferrer"><span className="qic" style={{ background: "#25D366" }}>💬</span>WhatsApp</a>
            <a href={`tel:+${store.whatsapp}`}><span className="qic" style={{ background: "#007AFF" }}>📞</span>কল</a>
            {store.facebook && <a href={store.facebook} target="_blank" rel="noreferrer"><span className="qic" style={{ background: "#1877F2" }}>f</span>Facebook</a>}
            <a href={`https://www.google.com/maps/dir/?api=1&destination=${store.lat},${store.lng}`} target="_blank" rel="noreferrer"><span className="qic" style={{ background: "#FF9500" }}>🧭</span>Direction</a>
          </div>

          {msg && <div className="notice notice-ok">{msg}</div>}

          {!full ? (
            <>
              {products.length > 0 && (
                <>
                  <h3 style={{ margin: "12px 0 9px", fontSize: 16 }}>জনপ্রিয় পণ্য</h3>
                  <div className="prod-grid">
                    {products.slice(0, 2).map((p) => <ProductCard key={p.id} p={p} store={store} />)}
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
                loading ? <div className="empty">লোড হচ্ছে…</div> :
                products.length === 0 ? <div className="empty">এখনো কোনো পণ্য যোগ করা হয়নি।<br />WhatsApp-এ message করে জিজ্ঞেস করুন।</div> :
                <div className="prod-grid">{products.map((p) => <ProductCard key={p.id} p={p} store={store} />)}</div>
              )}

              {tab === "about" && (
                <div className="group">
                  <div className="group-row"><span>বিবরণ</span><b style={{ textAlign: "right", maxWidth: "65%" }}>{store.description || "—"}</b></div>
                  <div className="group-row"><span>ঠিকানা / এলাকা</span><b>{store.area}, {store.district}</b></div>
                  <div className="group-row"><span>দোকানের ধরন</span><b>{TYPE_BN[store.type]}{store.type === "virtual" ? " (আনুমানিক এলাকা)" : ""}</b></div>
                  <div className="group-row"><span>ডেলিভারি এলাকা</span><b>{store.delivery_area || "—"}</b></div>
                  <div className="group-row"><span>ডেলিভারি চার্জ</span><b>{store.delivery_charge ? taka(store.delivery_charge) : "ফ্রি"}</b></div>
                  <div className="group-row"><span>খোলার সময়</span><b>{store.hours}</b></div>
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
              <div style={{ height: 16 }} />
            </>
          )}
        </div>

        <div className="actionbar">
          <a href={`tel:+${store.whatsapp}`} className="btn btn-soft" style={{ width: 48, flex: "0 0 auto" }}>📞</a>
          <a href={waLink(store)} target="_blank" rel="noreferrer" className="btn btn-wa" style={{ flex: 1 }}>💬 WhatsApp-এ Message করুন</a>
        </div>
      </div>
    </div>
  );
}

const CAT_EMOJI: Record<string, string> = {
  Fashion: "👕", Electronics: "🎧", Food: "🐟", Home: "🏠", Beauty: "💄", Grocery: "🛒", Services: "🔧",
};

function ProductCard({ p, store }: { p: Product; store: Store }) {
  return (
    <div className="prod">
      <div className="prod-img">
        {p.image_url ? <img src={p.image_url} alt={p.name} /> : (CAT_EMOJI[store.category] || "🛍️")}
      </div>
      <div style={{ padding: "10px 11px 11px" }}>
        <div style={{ fontWeight: 700, fontSize: 13.5, lineHeight: 1.3 }}>{p.name}</div>
        {p.description && <div style={{ color: "#8E8E93", fontSize: 12, marginTop: 2 }}>{p.description}</div>}
        <div style={{ marginTop: 5 }}>
          <span className="price">{taka(p.price)}</span>
          {p.old_price && <span className="old-price">{taka(p.old_price)}</span>}
        </div>
        <div style={{ margin: "6px 0 8px" }}>
          {p.stock === "in" && <span className="pill pill-green">স্টকে আছে</span>}
          {p.stock === "low" && <span className="pill pill-gold">অল্প বাকি</span>}
          {p.stock === "out" && <span className="pill pill-red">স্টক শেষ</span>}
        </div>
        <a href={waLink(store, p.name)} target="_blank" rel="noreferrer" className="btn btn-primary" style={{ minHeight: 34, padding: "7px 10px", fontSize: 12.5, borderRadius: 10 }}>
          অর্ডার / Message
        </a>
      </div>
    </div>
  );
}
