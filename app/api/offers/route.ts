import { NextResponse } from "next/server";
import { pool, ensureDb, customerFromToken, rateLimit, clientIp, canManageStore, damadamMinPct, toAsciiDigits } from "@/lib/db";

export const dynamic = "force-dynamic";
const clean = (v: any, max: number) => String(v ?? "").trim().slice(0, max);
const MAX_ROUNDS = 3;

async function expireOld() {
  await pool().query(
    `UPDATE offers SET status='expired', updated_at=now()
     WHERE status IN ('pending','countered','accepted') AND expires_at<=now() AND order_id IS NULL`);
}
const offerSelect = `
  SELECT o.*, p.name AS product_name, p.price AS product_price, p.image_url AS product_image,
         p.category AS product_category, p.stock AS product_stock,
         s.name AS store_name, s.district AS store_district, s.area AS store_area,
         s.logo_url AS store_logo_url, s.color AS store_color, s.whatsapp AS store_whatsapp,
         s.delivery_same AS store_delivery_same, s.delivery_other AS store_delivery_other,
         s.free_above AS store_free_above, s.rating AS store_rating,
         c.name AS customer_name, c.phone AS customer_phone
  FROM offers o JOIN products p ON p.id=o.product_id JOIN stores s ON s.id=o.store_id
  JOIN customers c ON c.id=o.customer_id`;

export async function GET(req: Request) {
  await ensureDb();
  await expireOld();
  const url = new URL(req.url);
  const customer = await customerFromToken(req);
  if (!customer) {
    return NextResponse.json({ offers: [], error: "দামাদামি দেখতে login করুন", code: "login_required" }, { status: 401 });
  }
  if (url.searchParams.get("seller") === "1") {
    const token = req.headers.get("x-owner-token") || "";
    const { hash } = await import("@/lib/db");
    const { rows } = await pool().query(
      `${offerSelect} WHERE s.seller_id=$1 OR ($2<>'' AND s.owner_hash=$2)
       ORDER BY o.created_at DESC LIMIT 100`,
      [customer.id, token ? hash(token) : ""]);
    return NextResponse.json({ offers: rows });
  }
  const { rows } = await pool().query(
    `${offerSelect} WHERE o.customer_id=$1 ORDER BY o.created_at DESC LIMIT 100`, [customer.id]);
  return NextResponse.json({ offers: rows });
}

export async function POST(req: Request) {
  await ensureDb();
  await expireOld();
  const customer = await customerFromToken(req);
  if (!customer) {
    return NextResponse.json({ error: "দামাদামি করতে আগে login করুন", code: "login_required" }, { status: 401 });
  }
  if (!(await rateLimit(clientIp(req), "create_offer", 20))) {
    return NextResponse.json({ error: "অনেক বেশি দামাদামি — কিছুক্ষণ পরে চেষ্টা করুন" }, { status: 429 });
  }
  const b = await req.json().catch(() => ({}));
  const productId = parseInt(b.product_id);
  const offerPrice = parseInt(toAsciiDigits(b.offer_price));
  const qty = Math.max(1, Math.min(99, parseInt(b.qty) || 1));
  if (!productId || !(offerPrice > 0)) {
    return NextResponse.json({ error: "আপনার দামটি লিখুন (টাকায়)" }, { status: 400 });
  }
  const { rows } = await pool().query(
    `SELECT p.*, s.damadam_enabled AS store_damadam, s.damadam_min_pct AS store_min_pct,
            s.damadam_auto_accept_pct AS store_auto_pct, s.seller_id, s.name AS store_name
     FROM products p JOIN stores s ON s.id=p.store_id
     WHERE p.id=$1 AND s.hidden=FALSE AND (s.verification_status='verified' OR s.is_demo=TRUE)`, [productId]);
  const prod = rows[0];
  if (!prod) return NextResponse.json({ error: "পণ্যটি পাওয়া যায়নি" }, { status: 404 });
  if (prod.seller_id && prod.seller_id === customer.id) {
    return NextResponse.json({ error: "নিজের দোকানের পণ্যে দামাদামি করা যাবে না" }, { status: 400 });
  }
  if (!prod.store_damadam || prod.damadam_enabled === false) {
    return NextResponse.json({ error: "এই পণ্যে দামাদামি বন্ধ আছে — দেওয়া দামেই কিনতে হবে" }, { status: 400 });
  }
  if (prod.stock === "out" || prod.stock_qty === 0) {
    return NextResponse.json({ error: "এই পণ্যের স্টক শেষ" }, { status: 400 });
  }
  if (offerPrice >= prod.price) {
    return NextResponse.json({ error: `দামাদামির দাম পণ্যের দাম ৳${prod.price}-এর কম হতে হবে — কম দাম প্রস্তাব করুন` }, { status: 400 });
  }
  if (offerPrice < Math.ceil(prod.price * 0.5)) {
    return NextResponse.json({ error: `অন্তত ৳${Math.ceil(prod.price * 0.5)} প্রস্তাব করুন (দামের অর্ধেকের কমে দামাদামি হয় না)` }, { status: 400 });
  }
  const variantSize = clean(b.variant_size, 60), variantColor = clean(b.variant_color, 60);
  const sizeOpts = String(prod.sizes || "").split(",").map((x: string) => x.trim()).filter(Boolean);
  const colorOpts = String(prod.colors || "").split(",").map((x: string) => x.trim()).filter(Boolean);
  if (sizeOpts.length && variantSize && !sizeOpts.includes(variantSize)) {
    return NextResponse.json({ error: "সঠিক Size বেছে নিন" }, { status: 400 });
  }
  if (colorOpts.length && variantColor && !colorOpts.includes(variantColor)) {
    return NextResponse.json({ error: "সঠিক Color বেছে নিন" }, { status: 400 });
  }
  const active = await pool().query(
    `SELECT id FROM offers WHERE customer_id=$1 AND product_id=$2 AND status IN ('pending','countered')`,
    [customer.id, productId]);
  if (active.rows[0]) {
    return NextResponse.json(
      { error: "এই পণ্যে আপনার দামাদামি ইতিমধ্যে চলছে — Account > আমার দামাদামি থেকে দেখুন", code: "active_offer", offer_id: active.rows[0].id },
      { status: 409 });
  }
  const minPct = damadamMinPct(prod, { damadam_min_pct: prod.store_min_pct });
  const minPrice = Math.ceil((prod.price * minPct) / 100);
  const autoPct = prod.store_auto_pct || 0;
  let status = "pending", sellerMessage = "";
  if (offerPrice < minPrice) {
    status = "rejected";
    sellerMessage = `দুঃখিত, এত কমে দেওয়া যাবে না। সর্বনিম্ন ৳${minPrice} হলে ভাবতে পারি — আবার প্রস্তাব করুন।`;
  } else if (autoPct > 0 && offerPrice >= Math.ceil((prod.price * autoPct) / 100)) {
    status = "accepted";
    sellerMessage = "আপনার দাম মেনে নেওয়া হয়েছে! এখন এই দামেই অর্ডার করুন।";
  }
  const ins = await pool().query(
    `INSERT INTO offers (product_id,store_id,customer_id,list_price,offer_price,current_price,
       last_by,status,message,seller_message,variant_size,variant_color,qty)
     VALUES ($1,$2,$3,$4,$5,$5,'customer',$6,$7,$8,$9,$10,$11) RETURNING *`,
    [productId, prod.store_id, customer.id, prod.price, offerPrice, status,
     clean(b.message, 200), sellerMessage, variantSize, variantColor, qty]);
  const offer = ins.rows[0];
  return NextResponse.json({
    offer, store_name: prod.store_name,
    message: status === "accepted" ? "🎉 দোকান আপনার দাম মেনে নিয়েছে!"
      : status === "rejected" ? sellerMessage
      : "✔ দামাদামি পাঠানো হয়েছে — দোকান উত্তর দিলে Account-এ দেখবেন (২৪ ঘণ্টা সময়)",
  }, { status: 201 });
}

export async function PATCH(req: Request) {
  await ensureDb();
  await expireOld();
  const customer = await customerFromToken(req);
  if (!customer) return NextResponse.json({ error: "login করুন", code: "login_required" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const id = parseInt(b.id);
  const action = String(b.action || "");
  const { rows } = await pool().query(
    `SELECT o.*, s.owner_hash AS _owner_hash, s.seller_id AS _seller_id, p.price AS product_price
     FROM offers o JOIN stores s ON s.id=o.store_id JOIN products p ON p.id=o.product_id WHERE o.id=$1`, [id]);
  const offer = rows[0];
  if (!offer) return NextResponse.json({ error: "দামাদামি পাওয়া যায়নি" }, { status: 404 });
  if (!["pending", "countered"].includes(offer.status)) {
    return NextResponse.json({ error: "এই দামাদামি শেষ হয়ে গেছে" }, { status: 400 });
  }
  const isSeller = await canManageStore(req, { owner_hash: offer._owner_hash, seller_id: offer._seller_id });
  const isCustomer = offer.customer_id === customer.id;
  const price = parseInt(toAsciiDigits(b.price));
  const msg = clean(b.message, 200);

  // Seller actions (only when customer spoke last)
  if (["accept", "counter", "reject"].includes(action)) {
    if (!isSeller) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    if (offer.last_by !== "customer") return NextResponse.json({ error: "ক্রেতার উত্তরের অপেক্ষা করুন" }, { status: 400 });
    if (action === "accept") {
      await pool().query(
        `UPDATE offers SET status='accepted', seller_message=$1, expires_at=now()+interval '24 hours', updated_at=now() WHERE id=$2`,
        [msg || "আপনার দাম মেনে নিলাম! এখন অর্ডার করুন।", id]);
    } else if (action === "reject") {
      await pool().query(
        `UPDATE offers SET status='rejected', seller_message=$1, updated_at=now() WHERE id=$2`,
        [msg || "দুঃখিত, এই দামে দেওয়া যাবে না।", id]);
    } else {
      if (!(price > offer.current_price && price < offer.list_price)) {
        return NextResponse.json({ error: `পাল্টা দাম ৳${offer.current_price}-এর বেশি ও ৳${offer.list_price}-এর কম হতে হবে` }, { status: 400 });
      }
      if (offer.rounds >= MAX_ROUNDS) {
        return NextResponse.json({ error: "দামাদামির সীমা শেষ — accept বা reject করুন" }, { status: 400 });
      }
      await pool().query(
        `UPDATE offers SET status='countered', current_price=$1, last_by='seller', rounds=rounds+1,
         seller_message=$2, expires_at=now()+interval '24 hours', updated_at=now() WHERE id=$3`,
        [price, msg, id]);
    }
  }
  // Customer actions (only when seller countered)
  else if (["accept_counter", "counter_back", "withdraw"].includes(action)) {
    if (!isCustomer) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    if (action === "withdraw") {
      await pool().query(`UPDATE offers SET status='rejected', message=$1, updated_at=now() WHERE id=$2`,
        ["ক্রেতা দামাদামি বাদ দিয়েছেন", id]);
    } else {
      if (offer.last_by !== "seller") return NextResponse.json({ error: "দোকানের উত্তরের অপেক্ষা করুন" }, { status: 400 });
      if (action === "accept_counter") {
        await pool().query(
          `UPDATE offers SET status='accepted', offer_price=current_price,
           expires_at=now()+interval '24 hours', updated_at=now() WHERE id=$1`, [id]);
      } else {
        if (!(price > 0 && price < offer.current_price)) {
          return NextResponse.json({ error: `নতুন প্রস্তাব ৳${offer.current_price}-এর কম হতে হবে` }, { status: 400 });
        }
        if (price < Math.ceil(offer.list_price * 0.5)) {
          return NextResponse.json({ error: "দামের অর্ধেকের কমে প্রস্তাব করা যাবে না" }, { status: 400 });
        }
        if (offer.rounds >= MAX_ROUNDS) {
          return NextResponse.json({ error: "দামাদামির সীমা শেষ — দোকানের দাম মেনে নিন বা বাদ দিন" }, { status: 400 });
        }
        await pool().query(
          `UPDATE offers SET status='pending', offer_price=$1, current_price=$1, last_by='customer',
           rounds=rounds+1, message=$2, expires_at=now()+interval '24 hours', updated_at=now() WHERE id=$3`,
          [price, msg, id]);
      }
    }
  } else {
    return NextResponse.json({ error: "অজানা action" }, { status: 400 });
  }
  const { rows: after } = await pool().query(`${offerSelect} WHERE o.id=$1`, [id]);
  return NextResponse.json({ offer: after[0] });
}
