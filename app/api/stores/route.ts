import { NextResponse } from "next/server";
import { pool, ensureDb, hash, rateLimit, clientIp, CATEGORIES, TYPES, validImage, validateVerification, resolveDistrict, customerFromToken, claimDeviceData, liveFields, normBdPhone, validTime, cleanOpenDays, effectivePlan, planRankSql } from "@/lib/db";

export const dynamic = "force-dynamic";

const storeOut = (r: any) => ({
  id: r.id, name: r.name, type: r.type, category: r.category, district: r.district, area: r.area, address: r.address ?? '', email: r.email ?? '',
  whatsapp: r.whatsapp, facebook: r.facebook, description: r.description, hours: r.hours,
  delivery_area: r.delivery_area, delivery_charge: r.delivery_charge,
  lat: r.lat, lng: r.lng, color: r.color, verified: r.verified, featured: effectivePlan(r) !== "free", plan: effectivePlan(r), plan_expires_at: r.plan_expires_at ?? null, plan_requested: r.plan_requested ?? "",
  hidden: r.hidden, is_demo: r.is_demo, rating: Number(r.rating),
  product_count: r.product_count ?? 0, review_count: r.review_count ?? 0,
  product_names: r.product_names ?? "",
  logo_url: r.logo_url ?? "", cover_url: r.cover_url ?? "",
  views: r.views ?? 0, wa_clicks: r.wa_clicks ?? 0, call_clicks: r.call_clicks ?? 0,
  order_count: r.order_count ?? 0, sold_count: r.sold_count ?? 0,
  delivery_same: r.delivery_same ?? 60, delivery_other: r.delivery_other ?? 120,
  free_above: r.free_above ?? 1000, advance_required: !!r.advance_required,
  verification_status: r.verification_status ?? 'pending', verify_path: r.verify_path ?? '',
  verification_level: r.verification_level ?? 0, doc_verified: !!r.doc_verified, district_id: r.district_id ?? null,
  reject_reason: r.reject_reason ?? '', fb_page_name: r.fb_page_name ?? '', trade_name: r.trade_name ?? '', name_match: r.name_match !== false, pending_name: r.pending_name ?? '',
  ...liveFields(r),
});

export async function GET(req: Request) {
  await ensureDb();
  const url = new URL(req.url);
  const mine = url.searchParams.get("mine") === "1";
  const owner = req.headers.get("x-owner-token") || "";
  const p = pool();
  if (mine) {
    const customer = await customerFromToken(req);
    if (customer && owner) await claimDeviceData(customer.id, owner);
    if (!owner && !customer) return NextResponse.json({ stores: [] });
    const { rows } = await p.query(
      `SELECT s.*, (SELECT COUNT(*)::int FROM products WHERE store_id=s.id) product_count,
       (SELECT COUNT(*)::int FROM reviews WHERE store_id=s.id) review_count,
       COALESCE((SELECT string_agg(name,' ') FROM products WHERE store_id=s.id),'') product_names,
       (SELECT COUNT(*)::int FROM orders WHERE store_id=s.id) order_count,
       (SELECT COUNT(*)::int FROM shop_follows WHERE store_id=s.id) follower_count,
       COALESCE((SELECT SUM(sold_count)::int FROM products WHERE store_id=s.id),0) sold_count
       FROM stores s WHERE ($1<>'' AND s.owner_hash=$1) OR ($2::int IS NOT NULL AND s.seller_id=$2)
       ORDER BY s.created_at DESC`, [owner ? hash(owner) : "", customer?.id ?? null]);
    return NextResponse.json({ stores: rows.map(storeOut) });
  }
  const { rows } = await p.query(
    `SELECT s.*, (SELECT COUNT(*)::int FROM products WHERE store_id=s.id) product_count,
     (SELECT COUNT(*)::int FROM reviews WHERE store_id=s.id) review_count,
     COALESCE((SELECT string_agg(name,' ') FROM products WHERE store_id=s.id),'') product_names,
     (SELECT COUNT(*)::int FROM orders WHERE store_id=s.id) order_count,
     (SELECT COUNT(*)::int FROM shop_follows WHERE store_id=s.id) follower_count,
     COALESCE((SELECT SUM(sold_count)::int FROM products WHERE store_id=s.id),0) sold_count
     FROM stores s WHERE s.hidden=FALSE AND (s.verification_status='verified' OR s.is_demo=TRUE) ORDER BY ${planRankSql()} DESC, s.rating DESC, s.created_at DESC LIMIT 500`);
  return NextResponse.json({ stores: rows.map(storeOut) });
}

const clean = (v: any, max: number) => String(v ?? "").trim().slice(0, max);

export async function POST(req: Request) {
  await ensureDb();
  const b = await req.json().catch(() => ({}));
  if (b.website) return NextResponse.json({ error: "spam" }, { status: 400 }); // honeypot
  const owner = req.headers.get("x-owner-token") || "";
  const seller = await customerFromToken(req);
  if (!seller) {
    return NextResponse.json(
      { error: "দোকান খুলতে আগে Seller account-এ login করুন (Account tab থেকে)", code: "login_required" },
      { status: 401 });
  }
  if (!(await rateLimit(clientIp(req), "create_store", 5))) {
    return NextResponse.json({ error: "অনেক বেশি চেষ্টা — এক ঘণ্টা পরে আবার চেষ্টা করুন" }, { status: 429 });
  }
  const name = clean(b.name, 80);
  const type = TYPES.includes(b.type) ? b.type : "";
  const category = CATEGORIES.includes(b.category) ? b.category : "";
  const districtRow = await resolveDistrict(b.district_id, b.district);
  const district = districtRow?.name_bn ?? "";
  const area = clean(b.area, 80);
  const whatsapp = normBdPhone(b.whatsapp);
  const facebook = clean(b.facebook, 200);
  const lat = Number(b.lat), lng = Number(b.lng);
  if (name.length < 3) return NextResponse.json({ error: "দোকানের নাম দিন" }, { status: 400 });
  if (!type || !category || !districtRow) return NextResponse.json({ error: "সঠিক জেলা বেছে নিন (64 জেলার তালিকা থেকে)" }, { status: 400 });
  if (!whatsapp) {
    return NextResponse.json({ error: "সঠিক WhatsApp নম্বর দিন (01XXXXXXXXX)" }, { status: 400 });
  }
  if (!(lat > 20.4 && lat < 26.8 && lng > 87.9 && lng < 92.8)) {
    return NextResponse.json({ error: "Map-এ দোকানের জায়গায় pin বসান" }, { status: 400 });
  }
  if (facebook && !/^https:\/\/(www\.)?(facebook\.com|fb\.com)\//.test(facebook)) {
    return NextResponse.json({ error: "Facebook page link ঠিকমতো দিন" }, { status: 400 });
  }
  const wa = whatsapp;
  const ver = validateVerification(b, facebook);
  if ("error" in ver) return NextResponse.json({ error: ver.error }, { status: 400 });
  const logo = String(b.logo_url ?? ""); const cover = String(b.cover_url ?? "");
  const openTime = validTime(b.open_time) ? b.open_time : "09:00";
  const closeTime = validTime(b.close_time) ? b.close_time : "22:00";
  const openDays = cleanOpenDays(b.open_days);
  const announcement = clean(b.announcement, 160);
  if (!validImage(logo) || !validImage(cover)) {
    return NextResponse.json({ error: "ছবি ঠিকমতো দিন (ছোট ছবি upload করুন)" }, { status: 400 });
  }
  if (seller.role !== "seller") {
    await pool().query("UPDATE customers SET role='seller' WHERE id=$1", [seller.id]);
  }
  if (owner) await claimDeviceData(seller.id, owner);
  const colors = ["#007AFF", "#FF3B30", "#34C759", "#FF9500", "#AF52DE", "#FF2D55", "#30B0C7", "#5856D6"];
  const color = colors[Math.floor(Math.random() * colors.length)];
  const { rows } = await pool().query(
    `INSERT INTO stores (name,type,category,district,area,whatsapp,facebook,description,hours,delivery_area,delivery_charge,lat,lng,color,owner_hash,logo_url,cover_url,delivery_same,delivery_other,free_above,advance_required,seller_id,verification_status,verify_path,verify_name,doc_type,doc_last4,doc_hash,doc_photo,fb_followers,bkash,agreement,trade_license,trade_photo,district_id,open_time,close_time,open_days,announcement,address,email,fb_page_name,trade_name,name_match)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$43,$23,$24,$25,$26,$27,$28,$29,$30,TRUE,$31,$32,$33,$34,$35,$36,$37,$38,$39,$40,$41,$42) RETURNING *`,
    [name, type, category, district, area, wa, facebook, clean(b.description, 500),
     clean(b.hours, 60) || "সকাল ৯টা – রাত ১০টা", clean(b.delivery_area, 80),
     Math.max(0, Math.min(1000, parseInt(b.delivery_charge) || 60)), lat, lng, color, hash(owner), logo, cover,
     Math.max(0, Math.min(1000, Number.isFinite(parseInt(b.delivery_same)) ? parseInt(b.delivery_same) : 60)),
     Math.max(0, Math.min(2000, Number.isFinite(parseInt(b.delivery_other)) ? parseInt(b.delivery_other) : 120)),
     Math.max(0, Math.min(100000, Number.isFinite(parseInt(b.free_above)) ? parseInt(b.free_above) : 1000)),
     !!b.advance_required, seller.id, ver.path, ver.name, ver.docType, ver.last4, ver.docHash, ver.photo, ver.followers, ver.bkash, ver.tradeLicense, ver.tradePhoto, districtRow.id, openTime, closeTime, openDays, announcement, clean(b.address, 200), clean(b.email, 120), ver.fbPageName, ver.tradeName, ver.nameMatch, ver.nameMatch ? 'pending' : 'name_mismatch']
  );
  return NextResponse.json({ store: storeOut(rows[0]) }, { status: 201 });
}
