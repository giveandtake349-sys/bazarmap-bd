"use client";
import { useEffect, useState } from "react";
import { Product, bn, taka, CAT_EMOJI, CAT_BN, ownerToken, calcDelivery, DIVISIONS, DELIVERY_METHOD_BN, savedCustomer } from "@/lib/ui";
import { ProductCard, HeartBtn } from "@/components/Widgets";

export default function ProductSheet({ product, onClose, onOpenStoreId, onOpenProduct, favIds, onToggleFav, flash }: {
  product: Product;
  onClose: () => void;
  onOpenStoreId: (id: number) => void;
  onOpenProduct: (p: Product) => void;
  favIds: Set<number>;
  onToggleFav: (type: "store" | "product", id: number) => void;
  flash: (ok: boolean, t: string) => void;
}) {
  const [p, setP] = useState<Product>(product);
  const [sameStore, setSameStore] = useState<Product[]>([]);
  const [similar, setSimilar] = useState<Product[]>([]);
  const [ordering, setOrdering] = useState(false);
  const [qty, setQty] = useState(1);
  const [form, setForm] = useState({ customer_name: "", phone: "", address: "", note: "", website: "" });
  const [method, setMethod] = useState<"courier" | "own" | "pickup">("courier");
  const [district, setDistrict] = useState(product.store_district || "ঢাকা");
  const [districtId, setDistrictId] = useState(0);
  const [districtRows, setDistrictRows] = useState<any[]>([]);
  useEffect(() => { fetch("/api/districts").then((r) => r.json()).then((d) => setDistrictRows(d.districts || [])).catch(() => {}); }, []);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ id: number; code: string; wa: string } | null>(null);

  useEffect(() => {
    setP(product); setDone(null); setOrdering(false); setQty(1); setMethod("courier");
    const acc = savedCustomer();
    if (acc) {
      setForm((f) => ({ ...f, customer_name: acc.customer.name,
        phone: acc.customer.phone.replace(/^88/, ""), address: acc.customer.address || f.address }));
      if (acc.customer.district) setDistrict(acc.customer.district);
    }
    setDistrict(product.store_district || "ঢাকা");
    fetch(`/api/products/${product.id}`).then((r) => r.json()).then((d) => {
      if (d.product) setP(d.product);
      setSameStore(d.same_store || []); setSimilar(d.similar || []);
    }).catch(() => {});
  }, [product]);

  const delivery = calcDelivery(
    { district: p.store_district, delivery_same: p.store_delivery_same, delivery_other: p.store_delivery_other, free_above: p.store_free_above },
    method, district, p.price * qty);
  const total = p.price * qty + delivery;
  const sameDistrict = district === p.store_district;
  const discount = p.old_price && p.old_price > p.price
    ? Math.round(((p.old_price - p.price) / p.old_price) * 100) : 0;

  async function placeOrder() {
    setBusy(true);
    const r = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-owner-token": ownerToken(),
        ...(savedCustomer() ? { "x-customer-token": savedCustomer()!.token } : {}) },
      body: JSON.stringify({ product_id: p.id, qty, delivery_method: method, district, district_id: districtId || undefined, ...form }),
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) {
      setDone({ id: d.order.id, code: d.order.order_code || "", wa: d.whatsapp_url });
      flash(true, `🎉 অর্ডার #${bn(d.order.id)} নেওয়া হয়েছে!`);
    } else flash(false, d.error || "অর্ডার করা যায়নি, আবার চেষ্টা করুন।");
  }

  return (
    <div className="sheet-wrap" style={{ zIndex: 1400 }} onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} style={{ maxHeight: "96dvh" }}>
        <div className="handle" />
        <div style={{ padding: "4px 14px 10px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="pill pill-blue">{CAT_BN[p.category] || p.category || "পণ্য"}</span>
            <span style={{ display: "flex", gap: 7 }}>
              <HeartBtn active={favIds.has(p.id)} onClick={() => onToggleFav("product", p.id)} />
              <button onClick={onClose} aria-label="বন্ধ করুন" className="close-btn">✕</button>
            </span>
          </div>

          <div className="prod-hero">
            {p.image_url ? <img src={p.image_url} alt={p.name} /> : (CAT_EMOJI[p.category] || "🛍️")}
            {discount > 0 && <span className="discount-badge" style={{ fontSize: 12.5, padding: "4px 9px" }}>-{bn(discount)}% ছাড়</span>}
          </div>

          <h2 style={{ margin: "13px 0 3px", fontSize: 20, lineHeight: 1.3 }}>{p.name}</h2>
          {p.description && <p style={{ color: "#636366", margin: "0 0 8px", fontSize: 14 }}>{p.description}</p>}
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: 23, fontWeight: 800, color: "#007AFF" }}>{taka(p.price)}</span>
            {p.old_price && <span className="old-price" style={{ fontSize: 14 }}>{taka(p.old_price)}</span>}
            {p.stock === "in" && <span className="pill pill-green">স্টকে আছে</span>}
            {p.stock === "low" && <span className="pill pill-gold">অল্প বাকি — তাড়াতাড়ি অর্ডার করুন</span>}
            {p.stock === "out" && <span className="pill pill-red">স্টক শেষ</span>}
          </div>

          {p.store_name && (
            <button className="store-strip" onClick={() => onOpenStoreId(p.store_id)}>
              <span className="avatar" style={{ width: 40, height: 40, fontSize: 16, borderRadius: 12, background: `linear-gradient(135deg, ${p.store_color || "#007AFF"}, ${(p.store_color || "#007AFF")}88)` }}>
                {p.store_name.trim()[0]}
              </span>
              <span style={{ flex: 1, textAlign: "left", minWidth: 0 }}>
                <span style={{ display: "block", fontWeight: 800, fontSize: 14, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {p.store_name}
                </span>
                <span style={{ color: "#8E8E93", fontSize: 12, fontWeight: 600 }}>
                  {p.store_area}, {p.store_district} · COD available
                </span>
              </span>
              <span style={{ color: "#007AFF", fontWeight: 700, fontSize: 12.5 }}>দোকান দেখুন ›</span>
            </button>
          )}

          {done ? (
            <div className="card" style={{ textAlign: "center", marginTop: 14 }}>
              <div style={{ fontSize: 38 }}>🎉</div>
              <b style={{ fontSize: 16.5 }}>অর্ডার {done.code} নেওয়া হয়েছে!</b>
              <p style={{ color: "#636366", fontSize: 13.5, margin: "6px 0 12px" }}>
                Seller আপনার অর্ডার dashboard-এ দেখতে পাবেন। Order code <b>{done.code}</b> মনে রাখুন — code ও মোবাইল নম্বর দিয়ে যেকোনো সময় অর্ডারের অবস্থা দেখতে পারবেন। এখন WhatsApp-এ বিবরণ পাঠিয়ে নিশ্চিত করুন।
              </p>
              <a className="btn btn-wa" href={done.wa} target="_blank" rel="noreferrer">💬 WhatsApp-এ অর্ডার পাঠান</a>
              <button className="btn btn-soft" style={{ marginTop: 8 }} onClick={onClose}>বন্ধ করুন</button>
            </div>
          ) : !ordering ? (
            <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
              <button className="btn btn-primary" style={{ flex: 1.4 }} disabled={p.stock === "out"}
                onClick={() => setOrdering(true)}>
                {p.stock === "out" ? "স্টক শেষ" : "🛒 অর্ডার করুন"}
              </button>
              {p.store_whatsapp && (
                <a className="btn btn-wa" style={{ flex: 1 }}
                  href={`https://wa.me/${p.store_whatsapp}?text=${encodeURIComponent(`আসসালামু আলাইকুম, BazarMap BD থেকে "${p.name}" (${taka(p.price)}) পণ্যটি সম্পর্কে জানতে চাই।`)}`}
                  target="_blank" rel="noreferrer">💬 Message</a>
              )}
            </div>
          ) : (
            <div className="card" style={{ marginTop: 14 }}>
              <h3 style={{ margin: "0 0 11px", fontSize: 16 }}>অর্ডারের তথ্য দিন</h3>
              <div className="field" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <label style={{ margin: 0 }}>পরিমাণ</label>
                <span className="qty-stepper">
                  <button onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
                  <b>{bn(qty)}</b>
                  <button onClick={() => setQty(Math.min(99, qty + 1))}>＋</button>
                </span>
              </div>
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
                {(p.store_free_above ?? 1000) > 0 && (
                  <div style={{ fontSize: 12, color: "#1E9E4A", fontWeight: 700, marginTop: 6 }}>
                    🎁 {taka(p.store_free_above ?? 1000)}+ অর্ডারে ডেলিভারি ফ্রি
                  </div>
                )}
                {p.store_advance_required && method !== "pickup" && (
                  <div style={{ fontSize: 12, color: "#B8860B", fontWeight: 700, marginTop: 4 }}>
                    ⚠️ এই দোকানে ডেলিভারি চার্জ অগ্রিম দিতে হতে পারে — seller WhatsApp-এ জানাবেন।
                  </div>
                )}
              </div>
              {method !== "pickup" && (
                <div className="field"><label>আপনার জেলা *</label>
                  <select value={district} onChange={(e) => {
                      setDistrict(e.target.value);
                      setDistrictId(districtRows.find((r) => r.name === e.target.value)?.id || 0);
                    }}>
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
                  <div style={{ fontSize: 12, color: "#8E8E93", fontWeight: 600, marginTop: 5 }}>
                    আনুমানিক সময়: {sameDistrict ? "১–২ দিন (একই জেলা)" : "২–৪ দিন (অন্য জেলা)"}
                  </div>
                </div>
              )}
              <div className="field"><label>আপনার নাম *</label>
                <input placeholder="যেমন: রহিম উদ্দিন" value={form.customer_name}
                  onChange={(e) => setForm({ ...form, customer_name: e.target.value })} /></div>
              <div className="field"><label>মোবাইল নম্বর *</label>
                <input placeholder="01XXXXXXXXX" inputMode="tel" value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              {method !== "pickup" && <div className="field"><label>ডেলিভারির ঠিকানা *</label>
                <textarea rows={2} placeholder="বাসা/হোল্ডিং, রোড, এলাকা, জেলা" value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>}
              <div className="field"><label>নোট (যদি থাকে)</label>
                <input placeholder="যেমন: সন্ধ্যার পরে ডেলিভারি দিবেন" value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
              <div className="group" style={{ marginBottom: 12 }}>
                <div className="group-row"><span>পণ্য × {bn(qty)}</span><b>{taka(p.price * qty)}</b></div>
                <div className="group-row"><span>ডেলিভারি চার্জ ({DELIVERY_METHOD_BN[method]})</span><b>{delivery ? taka(delivery) : "ফ্রি"}</b></div>
                <div className="group-row"><span><b>সর্বমোট COD (পণ্য হাতে পেয়ে টাকা)</b></span><b style={{ color: "#007AFF", fontSize: 16 }}>{taka(total)}</b></div>
              </div>
              <input style={{ display: "none" }} tabIndex={-1} autoComplete="off" value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })} />
              <button className="btn btn-primary" disabled={busy} onClick={placeOrder}>
                {busy ? "অর্ডার হচ্ছে…" : `অর্ডার নিশ্চিত করুন · ${taka(total)}`}
              </button>
              <button className="btn btn-soft" style={{ marginTop: 8 }} onClick={() => setOrdering(false)}>ফিরে যান</button>
            </div>
          )}

          {sameStore.length > 0 && (
            <>
              <h3 className="section-title">এই দোকানের আরও পণ্য</h3>
              <div className="prod-grid">
                {sameStore.slice(0, 4).map((x) => (
                  <ProductCard key={x.id} p={x} onTap={onOpenProduct} fav={favIds.has(x.id)} onFav={(y) => onToggleFav("product", y.id)} />
                ))}
              </div>
            </>
          )}
          {similar.length > 0 && (
            <>
              <h3 className="section-title">একই ধরনের আরও পণ্য</h3>
              <div className="prod-grid">
                {similar.slice(0, 4).map((x) => (
                  <ProductCard key={x.id} p={x} onTap={onOpenProduct} fav={favIds.has(x.id)} onFav={(y) => onToggleFav("product", y.id)} />
                ))}
              </div>
            </>
          )}
          <div style={{ height: 14 }} />
        </div>
      </div>
    </div>
  );
}
