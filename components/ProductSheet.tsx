"use client";
import { useEffect, useState } from "react";
import {
  Product, Review, bn, taka, CAT_EMOJI, CAT_BN, ownerToken, calcDelivery, DIVISIONS,
  DELIVERY_METHOD_BN, savedCustomer, cleanPhoneInput, loadCart, saveCart, productImages, stars, authHeaders, toAsciiDigits,
} from "@/lib/ui";
import { ProductCard, HeartBtn, ShopLogo } from "@/components/Widgets";

export default function ProductSheet({ product, onClose, onOpenStoreId, onOpenProduct, favIds, onToggleFav, flash, onCategory, onCart }: {
  product: Product;
  onClose: () => void;
  onOpenStoreId: (id: number) => void;
  onOpenProduct: (p: Product) => void;
  favIds: Set<number>;
  onToggleFav: (type: "store" | "product", id: number) => void;
  flash: (ok: boolean, t: string) => void;
  onCategory: (cat: string) => void;
  onCart: () => void;
}) {
  const [p, setP] = useState<Product>(product);
  const [sameStore, setSameStore] = useState<Product[]>([]);
  const [similar, setSimilar] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [imgIdx, setImgIdx] = useState(0);
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [ordering, setOrdering] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [qty, setQty] = useState(1);
  const [form, setForm] = useState({ customer_name: "", phone: "", address: "", note: "", website: "" });
  const [method, setMethod] = useState<"courier" | "own" | "pickup">("courier");
  const [district, setDistrict] = useState(product.store_district || "ঢাকা");
  const [districtId, setDistrictId] = useState(0);
  const [districtRows, setDistrictRows] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ id: number; code: string; wa: string } | null>(null);
  const [rev, setRev] = useState({ author: "", rating: 5, text: "" });
  const [comparison, setComparison] = useState<Product[]>([]);
  const [offerForm, setOfferForm] = useState(false);
  const [offerPrice, setOfferPrice] = useState("");
  const [offerMsg, setOfferMsg] = useState("");
  const [offerBusy, setOfferBusy] = useState(false);
  const [myOffer, setMyOffer] = useState<any>(null);

  useEffect(() => { fetch("/api/districts").then((r) => r.json()).then((d) => setDistrictRows(d.districts || [])).catch(() => {}); }, []);

  useEffect(() => {
    setP(product); setDone(null); setOrdering(false); setConfirming(false); setQty(1); setMethod("courier");
    setImgIdx(0); setSize(""); setColor("");
    setDistrict(product.store_district || "ঢাকা");
    const acc = savedCustomer();
    if (acc) {
      setForm((f) => ({ ...f, customer_name: acc.customer.name,
        phone: acc.customer.phone.replace(/^88/, ""), address: acc.customer.address || f.address }));
      if (acc.customer.district) setDistrict(acc.customer.district);
    }
    const accDistrict = acc?.customer.district || product.store_district || "ঢাকা";
    fetch(`/api/products/${product.id}?district=${encodeURIComponent(accDistrict)}`)
      .then((r) => r.json()).then((d) => {
        if (d.product) setP(d.product);
        setSameStore(d.same_store || []); setSimilar(d.similar || []); setReviews(d.reviews || []);
        setComparison(d.comparison || []);
      }).catch(() => {});
    setMyOffer(null); setOfferForm(false); setOfferPrice(""); setOfferMsg("");
    if (acc) {
      fetch("/api/offers", { headers: authHeaders() }).then((r) => r.json()).then((d) => {
        const mine = (d.offers || []).find((o: any) =>
          o.product_id === product.id && ["pending", "countered", "accepted"].includes(o.status));
        if (mine) setMyOffer(mine);
      }).catch(() => {});
    }
    document.querySelector(".product-page")?.scrollTo({ top: 0 });
  }, [product]);

  useEffect(() => {
    if (!district) return;
    fetch(`/api/products/${product.id}?district=${encodeURIComponent(district)}`)
      .then((r) => r.json()).then((d) => setComparison(d.comparison || [])).catch(() => {});
  }, [district, product.id]);

  async function submitOffer() {
    if (!savedCustomer()) { flash(false, "🤝 দামাদামি করতে আগে Account tab থেকে login করুন"); return; }
    if (!variantOk()) return;
    const price = parseInt(toAsciiDigits(offerPrice));
    if (!(price > 0)) { flash(false, "আপনার দামটি লিখুন (টাকায়)"); return; }
    setOfferBusy(true);
    const r = await fetch("/api/offers", {
      method: "POST", headers: authHeaders(true),
      body: JSON.stringify({ product_id: p.id, offer_price: price, qty,
        variant_size: size, variant_color: color, message: offerMsg }),
    });
    const d = await r.json().catch(() => ({}));
    setOfferBusy(false);
    if (r.ok) {
      flash(d.offer?.status !== "rejected", d.message || "✔ দামাদামি পাঠানো হয়েছে");
      if (d.offer && d.offer.status !== "rejected") setMyOffer(d.offer);
      setOfferForm(false);
    } else flash(false, d.error || "দামাদামি পাঠানো যায়নি");
  }
  const damadamOn = p.damadam_enabled !== false && (p as any).store_damadam_enabled !== false;

  const images = productImages(p);
  const sizes = String(p.sizes || "").split(",").map((x) => x.trim()).filter(Boolean);
  const colors = String(p.colors || "").split(",").map((x) => x.trim()).filter(Boolean);
  const delivery = calcDelivery(
    { district: p.store_district, delivery_same: p.store_delivery_same, delivery_other: p.store_delivery_other, free_above: p.store_free_above },
    method, district, p.price * qty);
  const total = p.price * qty + delivery;
  const sameDistrict = district === p.store_district;
  const discount = p.old_price && p.old_price > p.price
    ? Math.round(((p.old_price - p.price) / p.old_price) * 100) : 0;
  const rating = p.product_rating || p.store_rating || 0;

  function variantOk() {
    if (sizes.length && !size) { flash(false, "Size বেছে নিন"); return false; }
    if (colors.length && !color) { flash(false, "Color বেছে নিন"); return false; }
    return true;
  }
  function addToCart(openCart = false) {
    if (!variantOk()) return;
    const cart = loadCart();
    const key = (i: any) => i.product_id === p.id && i.variant_size === size && i.variant_color === color;
    const found = cart.find(key);
    if (found) found.qty += qty;
    else cart.push({
      product_id: p.id, store_id: p.store_id, store_name: p.store_name || "",
      store_district: p.store_district || "", name: p.name, price: p.price,
      image_url: images[0] || "", qty, variant_size: size, variant_color: color,
      delivery_same: p.store_delivery_same ?? 60, delivery_other: p.store_delivery_other ?? 120,
      free_above: p.store_free_above ?? 1000,
    });
    saveCart(cart);
    flash(true, "🛒 Cart-এ যোগ হয়েছে!");
    if (openCart) onCart();
  }

  async function placeOrder() {
    if (!variantOk()) return;
    setBusy(true);
    const r = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-owner-token": ownerToken(),
        ...(savedCustomer() ? { "x-customer-token": savedCustomer()!.token } : {}) },
      body: JSON.stringify({ product_id: p.id, qty, delivery_method: method, district,
        district_id: districtId || undefined, variant_size: size, variant_color: color, ...form }),
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) {
      setDone({ id: d.order.id, code: d.order.order_code || "", wa: d.whatsapp_url });
      flash(true, `🎉 অর্ডার ${d.order.order_code} নেওয়া হয়েছে!`);
    } else flash(false, d.error || "অর্ডার করা যায়নি, আবার চেষ্টা করুন।");
  }

  async function submitReview() {
    const r = await fetch("/api/reviews", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ store_id: p.store_id, product_id: p.id, ...rev }),
    });
    if (r.ok) {
      setReviews([{ id: Date.now(), author: rev.author || "ক্রেতা", rating: rev.rating, text: rev.text, created_at: "" }, ...reviews]);
      setRev({ author: "", rating: 5, text: "" }); flash(true, "রিভিউ দেওয়ার জন্য ধন্যবাদ!");
    } else flash(false, "রিভিউ দেওয়া যায়নি।");
  }

  return (
    <div className="product-page">
      <div className="product-topbar">
        <button className="close-btn" onClick={onClose} aria-label="ফিরে যান">←</button>
        <button className="product-search" onClick={onClose}>🔍 দোকান, পণ্য বা জেলা খুঁজুন…</button>
        <button className="close-btn" onClick={onCart} aria-label="Cart">🛒</button>
        <button className="close-btn" aria-label="Share" onClick={async () => {
          const text = `${p.name} — ${taka(p.price)} · ${p.store_name || ""}, ${p.store_district || ""} | BazarMap BD ${location.href}`;
          try {
            if (navigator.share) await navigator.share({ title: p.name, text, url: location.href });
            else { await navigator.clipboard.writeText(text); flash(true, "🔗 Link copy হয়েছে!"); }
          } catch { /* user cancelled */ }
        }}>↗</button>
        <HeartBtn active={favIds.has(p.id)} onClick={() => onToggleFav("product", p.id)} />
      </div>

      <div className="product-scroll">
        {/* Gallery */}
        <div className="gallery">
          {images.length
            ? <img src={images[imgIdx]} alt={p.name} />
            : <span style={{ fontSize: 84 }}>{CAT_EMOJI[p.category] || "🛍️"}</span>}
          {discount > 0 && <span className="discount-badge" style={{ fontSize: 13, padding: "5px 10px" }}>-{bn(discount)}% ছাড়</span>}
          {images.length > 1 && <span className="gallery-count">{bn(imgIdx + 1)}/{bn(images.length)}</span>}
        </div>
        {images.length > 1 && (
          <div className="thumb-row">
            {images.map((im, i) => (
              <button key={i} className={`thumb ${i === imgIdx ? "active" : ""}`} onClick={() => setImgIdx(i)}>
                <img src={im} alt="" />
              </button>
            ))}
          </div>
        )}

        <div style={{ padding: "13px 14px 0" }}>
          {/* Title / rating / sold */}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button className="pill pill-blue" style={{ border: 0 }} onClick={() => onCategory(p.category)}>
              {CAT_BN[p.category] || p.category}{p.subcategory ? ` · ${p.subcategory}` : ""} ›
            </button>
            {p.brand && <span className="pill pill-gray">{p.brand}</span>}
            {p.sku && <span className="pill pill-gray">SKU: {p.sku}</span>}
          </div>
          <h1 style={{ margin: "9px 0 5px", fontSize: 20, lineHeight: 1.32 }}>{p.name}</h1>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 12.5, fontWeight: 700, color: "#636366" }}>
            <span style={{ color: "#FF9500" }}>★ {bn(rating || "—")}</span>
            <span>{bn(p.product_review_count || 0)} রিভিউ</span>
            <span>{bn(p.sold_count || 0)}টি বিক্রি হয়েছে</span>
            <span>♥ {bn(p.favorite_count || 0)}</span>
          </div>

          {/* Price */}
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
            <span style={{ fontSize: 26, fontWeight: 800, color: "#007AFF" }}>{taka(p.price)}</span>
            {p.old_price && <span className="old-price" style={{ fontSize: 15 }}>{taka(p.old_price)}</span>}
            {discount > 0 && <span className="pill pill-red">{bn(discount)}% ছাড়</span>}
          </div>
          <div style={{ marginTop: 7 }}>
            {p.stock === "out" || p.stock_qty === 0
              ? <span className="pill pill-red">স্টক শেষ</span>
              : p.stock_qty !== undefined && p.stock_qty >= 0
                ? <span className={`pill ${p.stock_qty <= 5 ? "pill-gold" : "pill-green"}`}>
                    {p.stock_qty <= 5 ? `⚠️ মাত্র ${bn(p.stock_qty)}টি বাকি` : `স্টকে আছে (${bn(p.stock_qty)}টি)`}
                  </span>
                : <span className={`pill ${p.stock === "low" ? "pill-gold" : "pill-green"}`}>
                    {p.stock === "low" ? "অল্প বাকি" : "স্টকে আছে"}
                  </span>}
          </div>

          {/* Variants */}
          {sizes.length > 0 && (
            <div style={{ marginTop: 15 }}>
              <b style={{ fontSize: 14 }}>Size {size && <span style={{ color: "#007AFF" }}>· {size}</span>}</b>
              <div className="variant-row">
                {sizes.map((x) => (
                  <button key={x} className={`variant ${size === x ? "active" : ""}`} onClick={() => setSize(x)}>{x}</button>
                ))}
              </div>
            </div>
          )}
          {colors.length > 0 && (
            <div style={{ marginTop: 13 }}>
              <b style={{ fontSize: 14 }}>Color {color && <span style={{ color: "#007AFF" }}>· {color}</span>}</b>
              <div className="variant-row">
                {colors.map((x) => (
                  <button key={x} className={`variant ${color === x ? "active" : ""}`} onClick={() => setColor(x)}>{x}</button>
                ))}
              </div>
            </div>
          )}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 15 }}>
            <b style={{ fontSize: 14 }}>পরিমাণ</b>
            <span className="qty-stepper">
              <button onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
              <b>{bn(qty)}</b>
              <button onClick={() => setQty(Math.min(99, qty + 1))}>＋</button>
            </span>
          </div>

          {/* Delivery / payment / return / seller */}
          <div className="group" style={{ marginTop: 16 }}>
            <div className="group-row"><span>🚚 ডেলিভারি</span>
              <b>{sameDistrict ? "১–২ দিন" : "২–৪ দিন"} · {delivery ? taka(delivery) : "ফ্রি"}</b></div>
            <div className="group-row"><span>📍 আপনার জেলা</span>
              <select value={district} onChange={(e) => {
                  setDistrict(e.target.value);
                  setDistrictId(districtRows.find((r) => r.name === e.target.value)?.id || 0);
                }} style={{ border: 0, background: "#F2F2F7", borderRadius: 9, padding: "6px 8px", fontWeight: 700, fontSize: 13, maxWidth: "55%" }}>
                {(districtRows.length
                  ? [...new Set(districtRows.map((r) => r.division))].map((name) => ({
                      name, districts: districtRows.filter((r) => r.division === name),
                    }))
                  : DIVISIONS
                ).map((div: any) => (
                  <optgroup key={div.name} label={`${div.name} বিভাগ`}>
                    {div.districts.map((d: any) => <option key={d.name} value={d.name}>{d.name}</option>)}
                  </optgroup>
                ))}
              </select>
            </div>
            <div className="group-row"><span>💵 পেমেন্ট</span>
              <b>COD — পণ্য হাতে পেয়ে টাকা{p.store_advance_required ? " (চার্জ অগ্রিম লাগতে পারে)" : ""}</b></div>
            <div className="group-row"><span>↩️ রিটার্ন</span>
              <b>{p.return_days ? `${bn(p.return_days)} দিনের মধ্যে` : "রিটার্ন নাই"}</b></div>
            {p.warranty && <div className="group-row"><span>🛡️ ওয়ারেন্টি</span><b>{p.warranty}</b></div>}
            {p.weight && <div className="group-row"><span>⚖️ ওজন</span><b>{p.weight}</b></div>}
            {(p.store_free_above ?? 1000) > 0 && (
              <div className="group-row"><span>🎁 ফ্রি ডেলিভারি</span><b>{taka(p.store_free_above ?? 1000)}+ অর্ডারে</b></div>
            )}
          </div>

          {p.store_name && (
            <button className="store-strip" onClick={() => onOpenStoreId(p.store_id)}>
              <ShopLogo name={p.store_name} logo={p.store_logo_url} color={p.store_color} size={46} />
              <span style={{ flex: 1, textAlign: "left", minWidth: 0 }}>
                <span style={{ display: "block", fontWeight: 800, fontSize: 14.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {p.store_name} {p.store_verified && <span style={{ color: "#007AFF" }}>✔</span>}
                </span>
                <span style={{ color: "#8E8E93", fontSize: 12, fontWeight: 600 }}>
                  {p.store_area}, {p.store_district} · ★ {bn(p.store_rating || "—")}
                  {p.store_verified ? " · ⭐ Verified Pro" : ""}
                </span>
              </span>
              <span className="pill pill-blue">দোকান দেখুন ›</span>
            </button>
          )}

          {/* Order form / done */}
          {done ? (
            <div className="card" style={{ textAlign: "center", marginTop: 16 }}>
              <div style={{ fontSize: 38 }}>🎉</div>
              <b style={{ fontSize: 16.5 }}>অর্ডার {done.code} নেওয়া হয়েছে!</b>
              <p style={{ color: "#636366", fontSize: 13.5, margin: "6px 0 12px" }}>
                Order code <b>{done.code}</b> মনে রাখুন — code ও মোবাইল নম্বর দিয়ে অর্ডারের অবস্থা দেখতে পারবেন।
                এখন WhatsApp-এ বিবরণ পাঠিয়ে নিশ্চিত করুন।
              </p>
              <a className="btn btn-wa" href={done.wa} target="_blank" rel="noreferrer">💬 WhatsApp-এ অর্ডার পাঠান</a>
            </div>
          ) : ordering && (
            <div className="card" style={{ marginTop: 16 }} id="order-form">
              <h3 style={{ margin: "0 0 11px", fontSize: 16 }}>অর্ডারের তথ্য দিন</h3>
              <div className="field"><label>ডেলিভারির ধরন *</label>
                <div style={{ display: "grid", gap: 7 }}>
                  {(["courier", "own", "pickup"] as const).map((m) => {
                    const disabled = m === "own" && !sameDistrict;
                    const charge = calcDelivery(
                      { district: p.store_district, delivery_same: p.store_delivery_same, delivery_other: p.store_delivery_other, free_above: p.store_free_above },
                      m, district, p.price * qty);
                    return (
                      <button key={m} disabled={disabled} onClick={() => setMethod(m)}
                        className={`delivery-option ${method === m ? "active" : ""}`}>
                        <span style={{ flex: 1, textAlign: "left" }}>
                          <b style={{ fontSize: 13.5 }}>{DELIVERY_METHOD_BN[m]}</b>
                          <span style={{ display: "block", color: "#8E8E93", fontSize: 11.5, fontWeight: 600 }}>
                            {m === "courier" && "Pathao/RedX/Steadfast — seller কুরিয়ার বুক করবেন"}
                            {m === "own" && (disabled ? "শুধু একই জেলায়" : "দোকান নিজে পৌঁছে দিবে")}
                            {m === "pickup" && "দোকান থেকে নিজে নিয়ে যাবেন"}
                          </span>
                        </span>
                        <b style={{ color: charge ? "#111" : "#1E9E4A", fontSize: 13 }}>{charge ? taka(charge) : "ফ্রি"}</b>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="verify-info-box" style={{ marginBottom: 12 }}>
                {savedCustomer()
                  ? <>✔ <b>{savedCustomer()!.customer.name}</b> হিসেবে login করা — অর্ডার account-এ save হবে।</>
                  : <>👤 Guest অর্ডার — account লাগবে না, শেষে <b>order code</b> দিয়ে tracking করা যাবে।</>}
              </div>
              <div className="field"><label>আপনার নাম *</label>
                <input placeholder="যেমন: রহিম উদ্দিন" value={form.customer_name}
                  onChange={(e) => setForm({ ...form, customer_name: e.target.value })} /></div>
              <div className="field"><label>মোবাইল নম্বর *</label>
                <input placeholder="01XXXXXXXXX" inputMode="tel" value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: cleanPhoneInput(e.target.value) })} /></div>
              {method !== "pickup" && (
                <div className="field"><label>ডেলিভারির ঠিকানা *</label>
                  <textarea rows={2} placeholder="বাসা/হোল্ডিং, রোড, এলাকা, জেলা" value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
              )}
              <div className="field"><label>নোট (যদি থাকে)</label>
                <input placeholder="যেমন: সন্ধ্যার পরে ডেলিভারি দিবেন" value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
              <div className="group" style={{ marginBottom: 12 }}>
                <div className="group-row"><span>পণ্য × {bn(qty)}{size ? ` · ${size}` : ""}{color ? ` · ${color}` : ""}</span><b>{taka(p.price * qty)}</b></div>
                <div className="group-row"><span>ডেলিভারি চার্জ</span><b>{delivery ? taka(delivery) : "ফ্রি"}</b></div>
                <div className="group-row"><span><b>সর্বমোট COD</b></span><b style={{ color: "#007AFF", fontSize: 16 }}>{taka(total)}</b></div>
              </div>
              <input style={{ display: "none" }} tabIndex={-1} autoComplete="off" value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })} />
              <button className="btn btn-primary" disabled={busy} onClick={placeOrder}>
                {busy ? "অর্ডার হচ্ছে…" : `অর্ডার নিশ্চিত করুন · ${taka(total)}`}
              </button>
            </div>
          )}

          {/* Price comparison across nearby shops */}
          {comparison.length > 1 && (
            <>
              <h2 className="section-title">⚖️ কাছের দোকানে এই পণ্য — দাম তুলনা</h2>
              <div className="card" style={{ padding: 6 }}>
                {comparison.map((x, i) => (
                  <button key={`${x.id}-${x.is_self ? "self" : "other"}`}
                    onClick={() => { if (!x.is_self) onOpenProduct(x); }}
                    style={{ width: "100%", border: 0, textAlign: "left", cursor: x.is_self ? "default" : "pointer",
                      background: i === 0 ? "#EAF7EE" : "transparent", borderRadius: 14,
                      padding: "9px 10px", display: "flex", gap: 9, alignItems: "center",
                      borderBottom: i < comparison.length - 1 ? ".5px solid #EDEDF0" : "none" }}>
                    <ShopLogo name={x.store_name || ""} logo={x.store_logo_url} color={x.store_color} size={38} />
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: "block", fontWeight: 800, fontSize: 13.5,
                        whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {(x.store_name || "").replace(" (ডেমো)", "")}
                        {x.is_self && <span className="pill pill-blue" style={{ marginLeft: 6 }}>এই দোকান</span>}
                        {i === 0 && <span className="pill pill-green" style={{ marginLeft: 6 }}>🏆 সবচেয়ে কম</span>}
                      </span>
                      <span style={{ display: "block", color: "#8E8E93", fontSize: 11.5, fontWeight: 600 }}>
                        {x.name} · {x.store_area}, {x.store_district} · ★ {bn(x.store_rating || "—")}
                      </span>
                      <span style={{ display: "block", color: "#636366", fontSize: 12, fontWeight: 700, marginTop: 2 }}>
                        দাম {taka(x.price)} + ডেলিভারি {x.delivery_to_you ? taka(x.delivery_to_you) : "ফ্রি"}
                        {" "}({district}-তে)
                      </span>
                    </span>
                    <span style={{ textAlign: "right", flex: "0 0 auto" }}>
                      <span style={{ display: "block", fontWeight: 900, fontSize: 15,
                        color: i === 0 ? "#1E9E4A" : "#111" }}>{taka(x.total_to_you || x.price)}</span>
                      <span style={{ fontSize: 10.5, color: "#8E8E93", fontWeight: 700 }}>সর্বমোট</span>
                    </span>
                  </button>
                ))}
              </div>
              <div style={{ fontSize: 11.5, color: "#8E8E93", fontWeight: 600, marginTop: 6 }}>
                একই ধরনের পণ্য অন্য দোকানে — ডেলিভারিসহ সর্বমোট দামে সাজানো। দোকানে tap করলেই সেই পণ্য খুলবে।
              </div>
            </>
          )}

          {/* Damadam */}
          {damadamOn && p.stock !== "out" && p.stock_qty !== 0 && (
            <div className="card" style={{ marginTop: 16, background: "#FFFBEB", boxShadow: "none", border: "1px solid #F5E2A8" }}>
              <b style={{ fontSize: 15 }}>🤝 দামাদামি করে কিনুন</b>
              <div style={{ fontSize: 12.5, color: "#636366", fontWeight: 600, margin: "4px 0 10px", lineHeight: 1.55 }}>
                দাম {taka(p.price)} — আপনার দাম প্রস্তাব করুন, দোকান মেনে নিলে সেই দামেই অর্ডার হবে।
                সর্বোচ্চ ৩ বার দাম বলা যাবে, উত্তর ২৪ ঘণ্টার মধ্যে।
              </div>
              {myOffer ? (
                <div style={{ fontSize: 13.5, fontWeight: 700, lineHeight: 1.6 }}>
                  {myOffer.status === "accepted"
                    ? <>🎉 দোকান <b>{taka(myOffer.current_price)}</b> দাম মেনে নিয়েছে!
                        Account &gt; আমার দামাদামি থেকে এই দামে অর্ডার করুন।</>
                    : myOffer.status === "countered"
                      ? <>💬 দোকান পাল্টা দাম দিয়েছে: <b>{taka(myOffer.current_price)}</b> —
                          Account &gt; আমার দামাদামি থেকে মেনে নিন বা আবার দাম বলুন।</>
                      : <>⏳ আপনার প্রস্তাব <b>{taka(myOffer.current_price)}</b> — দোকানের উত্তরের অপেক্ষায়।
                          অবস্থা Account &gt; আমার দামাদামিতে দেখবেন।</>}
                </div>
              ) : offerForm ? (
                <>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input inputMode="numeric" placeholder={`আপনার দাম (যেমন: ${Math.round(p.price * 0.85)})`}
                      value={offerPrice} onChange={(e) => setOfferPrice(toAsciiDigits(e.target.value).replace(/[^\d]/g, ""))}
                      style={{ flex: 1, border: "1px solid #E5D9A8", borderRadius: 11, padding: "9px 11px", fontSize: 14, fontWeight: 700, minWidth: 0 }} />
                    <button className="btn btn-primary btn-sm" disabled={offerBusy} onClick={submitOffer}
                      style={{ flex: "0 0 auto" }}>{offerBusy ? "পাঠানো হচ্ছে…" : "প্রস্তাব পাঠান"}</button>
                  </div>
                  <input placeholder="দোকানকে কিছু বলতে চাইলে লিখুন (optional)" value={offerMsg}
                    onChange={(e) => setOfferMsg(e.target.value)}
                    style={{ width: "100%", border: "1px solid #E5D9A8", borderRadius: 11, padding: "9px 11px", fontSize: 13, marginTop: 8, boxSizing: "border-box" }} />
                  <div style={{ fontSize: 11.5, color: "#8A6100", fontWeight: 600, marginTop: 7 }}>
                    অন্তত {taka(Math.ceil(p.price * 0.5))} প্রস্তাব করতে হবে।{size ? ` Size: ${size}` : ""}{color ? ` · Color: ${color}` : ""} · পরিমাণ {bn(qty)}টি
                  </div>
                </>
              ) : (
                <button className="btn btn-primary btn-sm" onClick={() => {
                  if (!savedCustomer()) { flash(false, "🤝 দামাদামি করতে আগে Account tab থেকে login করুন"); return; }
                  setOfferForm(true);
                }}>🤝 দামাদামি করুন</button>
              )}
            </div>
          )}

          {/* Description */}
          <h2 className="section-title">পণ্যের বিবরণ</h2>
          <div className="card" style={{ fontSize: 14, lineHeight: 1.65, color: "#3A3A3C", whiteSpace: "pre-wrap" }}>
            {p.description || "বিবরণ দেওয়া হয়নি। বিস্তারিত জানতে WhatsApp-এ message করুন।"}
            {(p.brand || p.subcategory || p.tags) && (
              <div style={{ marginTop: 10, display: "flex", gap: 6, flexWrap: "wrap" }}>
                {p.brand && <span className="pill pill-gray">Brand: {p.brand}</span>}
                {p.subcategory && <span className="pill pill-gray">{p.subcategory}</span>}
                {String(p.tags || "").split(",").map((t) => t.trim()).filter(Boolean)
                  .map((t) => <span key={t} className="pill pill-blue">#{t}</span>)}
              </div>
            )}
          </div>

          {/* Reviews */}
          <h2 className="section-title">রিভিউ ({bn(reviews.length)})</h2>
          {reviews.length === 0
            ? <div className="empty" style={{ padding: "18px" }}>এখনো রিভিউ নেই। প্রথম রিভিউ দিন!</div>
            : reviews.map((r) => (
              <div key={r.id} className="card" style={{ marginBottom: 9, display: "flex", gap: 10 }}>
                <div className="avatar" style={{ background: "#007AFF", width: 38, height: 38, fontSize: 16, borderRadius: 12 }}>
                  {(r.author || "ক")[0]}
                </div>
                <div>
                  <b>{r.author}</b> <span className="stars">{stars(r.rating)}</span>
                  <div style={{ color: "#3A3A3C", marginTop: 2, fontSize: 14 }}>{r.text}</div>
                </div>
              </div>
            ))}
          <div className="card" style={{ marginTop: 4 }}>
            <h3 style={{ marginTop: 0, fontSize: 15.5 }}>রিভিউ দিন</h3>
            <div style={{ fontSize: 24, marginBottom: 8 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} onClick={() => setRev({ ...rev, rating: n })}
                  style={{ border: 0, background: "none", fontSize: 24, color: n <= rev.rating ? "#FF9500" : "#D1D1D6", padding: 2 }}>★</button>
              ))}
            </div>
            <div className="field"><input placeholder="আপনার নাম" value={rev.author}
              onChange={(e) => setRev({ ...rev, author: e.target.value })} /></div>
            <div className="field"><textarea placeholder="আপনার অভিজ্ঞতা লিখুন…" rows={2} value={rev.text}
              onChange={(e) => setRev({ ...rev, text: e.target.value })} /></div>
            <button className="btn btn-soft" onClick={submitReview}>রিভিউ পাঠান</button>
          </div>

          {/* Same store row */}
          {sameStore.length > 0 && (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h2 className="section-title">এই দোকানের আরো পণ্য</h2>
                <button className="link-btn" onClick={() => onOpenStoreId(p.store_id)}>সব পণ্য দেখুন ›</button>
              </div>
              <div className="h-row">
                {sameStore.map((x) => (
                  <div key={x.id} style={{ flex: "0 0 44%" }}>
                    <ProductCard p={x} onTap={onOpenProduct} fav={favIds.has(x.id)}
                      onFav={(y) => onToggleFav("product", y.id)} />
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Related */}
          {similar.length > 0 && (
            <>
              <h2 className="section-title">সম্পর্কিত পণ্য</h2>
              <div className="prod-grid">
                {similar.slice(0, 6).map((x) => (
                  <ProductCard key={x.id} p={x} onTap={onOpenProduct} fav={favIds.has(x.id)}
                    onFav={(y) => onToggleFav("product", y.id)} />
                ))}
              </div>
            </>
          )}
          <div style={{ height: 18 }} />
        </div>
      </div>

      {confirming && !done && (
        <div className="confirm-sheet" onClick={() => setConfirming(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()} style={{ maxHeight: "88dvh" }}>
            <div className="handle" />
            <div style={{ padding: "6px 16px 18px" }}>
              <h3 style={{ margin: "4px 0 12px", fontSize: 17 }}>⚡ এক tap-এ অর্ডার নিশ্চিত করুন</h3>
              <div className="group" style={{ marginBottom: 12 }}>
                <div className="group-row"><span>{p.name} × {bn(qty)}{size ? ` · ${size}` : ""}{color ? ` · ${color}` : ""}</span><b>{taka(p.price * qty)}</b></div>
                <div className="group-row"><span>🚚 ডেলিভারি ({district})</span><b>{delivery ? taka(delivery) : "ফ্রি"}</b></div>
                <div className="group-row"><span><b>সর্বমোট COD</b></span><b style={{ color: "#007AFF", fontSize: 17 }}>{taka(total)}</b></div>
                <div className="group-row"><span>📍 ঠিকানা</span>
                  <b style={{ textAlign: "right", maxWidth: "62%" }}>{form.customer_name} · {form.phone}<br />{form.address}</b></div>
              </div>
              <button className="btn btn-primary" disabled={busy}
                onClick={async () => { await placeOrder(); setConfirming(false); }}>
                {busy ? "অর্ডার হচ্ছে…" : `✔ নিশ্চিত করুন · COD ${taka(total)}`}
              </button>
              <button className="btn btn-soft" style={{ marginTop: 8 }}
                onClick={() => { setConfirming(false); setOrdering(true);
                  setTimeout(() => document.getElementById("order-form")?.scrollIntoView({ behavior: "smooth" }), 80); }}>
                ঠিকানা / ডেলিভারি বদলান
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sticky bottom bar */}
      <div className="product-bottombar">
        {p.store_whatsapp && (
          <a className="btn btn-wa" style={{ width: 52, flex: "0 0 auto" }}
            href={`https://wa.me/${p.store_whatsapp}?text=${encodeURIComponent(`আসসালামু আলাইকুম, BazarMap BD থেকে "${p.name}" (${taka(p.price)}) পণ্যটি সম্পর্কে জানতে চাই।`)}`}
            target="_blank" rel="noreferrer" aria-label="WhatsApp">💬</a>
        )}
        <button className="btn btn-soft" style={{ flex: 1 }} disabled={p.stock === "out" || p.stock_qty === 0}
          onClick={() => addToCart(false)}>🛒 Cart-এ যোগ</button>
        <button className="btn btn-primary" style={{ flex: 1.2 }} disabled={p.stock === "out" || p.stock_qty === 0}
          onClick={() => {
            if (!variantOk()) return;
            const acc = savedCustomer();
            if (acc && acc.customer.name && acc.customer.phone && acc.customer.address && acc.customer.district) {
              setConfirming(true); // one-tap: saved address, just confirm total
            } else {
              setOrdering(true);
              setTimeout(() => document.getElementById("order-form")?.scrollIntoView({ behavior: "smooth" }), 80);
            }
          }}>
          {p.stock === "out" || p.stock_qty === 0 ? "স্টক শেষ" : "⚡ Buy Now"}
        </button>
      </div>
    </div>
  );
}
