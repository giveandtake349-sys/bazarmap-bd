import { NextResponse } from "next/server";
import { pool, ensureDb, hash, rateLimit, clientIp, DISTRICTS, DELIVERY_METHODS, deliveryCharge, customerFromToken, resolveDistrict, normBdPhone } from "@/lib/db";

export const dynamic = "force-dynamic";
const clean = (v: any, max: number) => String(v ?? "").trim().slice(0, max);

export async function POST(req: Request) {
  await ensureDb();
  const b = await req.json().catch(() => ({}));
  if (b.website) return NextResponse.json({ error: "spam" }, { status: 400 });
  if (!(await rateLimit(clientIp(req), "create_order", 20))) {
    return NextResponse.json({ error: "অনেক বেশি চেষ্টা — পরে আবার চেষ্টা করুন" }, { status: 429 });
  }
  const buyer = req.headers.get("x-owner-token") || "";
  const productId = parseInt(b.product_id);
  const qty = Math.max(1, Math.min(99, parseInt(b.qty) || 1));
  const customer = clean(b.customer_name, 60);
  const phone = normBdPhone(b.phone);
  const address = clean(b.address, 200);
  if (!productId) return NextResponse.json({ error: "পণ্য বেছে নিন" }, { status: 400 });
  if (customer.length < 2) return NextResponse.json({ error: "আপনার নাম দিন" }, { status: 400 });
  if (!phone) {
    return NextResponse.json({ error: "সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)" }, { status: 400 });
  }
  const method = DELIVERY_METHODS.includes(b.delivery_method) ? b.delivery_method : "courier";
  const districtRow = method === "pickup" ? null : await resolveDistrict(b.district_id, b.district);
  const district = districtRow?.name_bn ?? "";
  if (method !== "pickup") {
    if (!districtRow) return NextResponse.json({ error: "সঠিক জেলা বেছে নিন (64 জেলার তালিকা থেকে)" }, { status: 400 });
    if (address.length < 5) return NextResponse.json({ error: "ডেলিভারির ঠিকানা দিন" }, { status: 400 });
  }
  const p = pool();
  const { rows } = await p.query(
    `SELECT p.*, s.whatsapp AS store_whatsapp, s.name AS store_name, s.delivery_charge AS sdc, s.district AS sdistrict, s.district_id AS sdistrict_id, s.delivery_same, s.delivery_other, s.free_above, s.advance_required AS sadv
     FROM products p JOIN stores s ON s.id=p.store_id
     WHERE p.id=$1 AND s.hidden=FALSE AND (s.verification_status='verified' OR s.is_demo=TRUE)`, [productId]);
  const prod = rows[0];
  if (!prod) return NextResponse.json({ error: "পণ্যটি পাওয়া যায়নি" }, { status: 404 });
  if (prod.stock === "out" || prod.stock_qty === 0) return NextResponse.json({ error: "এই পণ্যের স্টক শেষ" }, { status: 400 });
  if (prod.stock_qty > 0 && qty > prod.stock_qty) {
    return NextResponse.json({ error: `স্টকে মাত্র ${prod.stock_qty}টি আছে` }, { status: 400 });
  }
  const variantSize = clean(b.variant_size, 60);
  const variantColor = clean(b.variant_color, 60);
  const sizeOpts = String(prod.sizes || "").split(",").map((x: string) => x.trim()).filter(Boolean);
  const colorOpts = String(prod.colors || "").split(",").map((x: string) => x.trim()).filter(Boolean);
  if (sizeOpts.length && !sizeOpts.includes(variantSize)) {
    return NextResponse.json({ error: "Size বেছে নিন" }, { status: 400 });
  }
  if (colorOpts.length && !colorOpts.includes(variantColor)) {
    return NextResponse.json({ error: "Color বেছে নিন" }, { status: 400 });
  }
  if (method === "own" && district !== prod.sdistrict) {
    return NextResponse.json({ error: "দোকানের নিজস্ব ডেলিভারি শুধু একই জেলায় — কুরিয়ার বেছে নিন" }, { status: 400 });
  }
  // Damadam: accepted offer -> agreed price (server re-validated, never client price)
  const account0 = await customerFromToken(req);
  let unitPrice = prod.price, offerId: number | null = null;
  if (b.offer_id) {
    if (!account0) return NextResponse.json({ error: "দামাদামির অর্ডারে login লাগবে" }, { status: 401 });
    const off = (await p.query(
      `SELECT * FROM offers WHERE id=$1 AND customer_id=$2 AND product_id=$3
       AND status='accepted' AND order_id IS NULL AND expires_at>now()`,
      [parseInt(b.offer_id), account0.id, productId])).rows[0];
    if (!off) return NextResponse.json({ error: "দামাদামির মেয়াদ শেষ বা দাম মেনে নেওয়া হয়নি — আবার দামাদামি করুন" }, { status: 400 });
    unitPrice = off.current_price; offerId = off.id;
  }
  const charge = deliveryCharge(
    { district: prod.sdistrict, delivery_same: prod.delivery_same, delivery_other: prod.delivery_other, free_above: prod.free_above },
    method, district || prod.sdistrict, unitPrice * qty);
  const total = unitPrice * qty + charge;
  const wa = phone;
  const account = account0;
  const orderCode = "BM-" + Math.random().toString(36).slice(2, 8).toUpperCase();
  const ins = await p.query(
    `INSERT INTO orders (store_id,product_id,product_name,unit_price,qty,delivery_charge,total,customer_name,phone,address,note,buyer_hash,delivery_method,district,advance_required,customer_id,order_code,district_id,variant_size,variant_color,offer_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21) RETURNING *`,
    [prod.store_id, productId, prod.name, unitPrice, qty, charge, total,
     customer, wa, address, clean(b.note, 200) + (offerId ? ` [দামাদামির দাম ৳${unitPrice}]` : ""), buyer ? hash(buyer) : "",
     method, method === "pickup" ? prod.sdistrict : district, !!prod.sadv && method !== "pickup",
     account?.id ?? null, orderCode, districtRow?.id ?? prod.sdistrict_id ?? null, variantSize, variantColor, offerId]);
  const order = ins.rows[0];
  if (offerId) await p.query("UPDATE offers SET status='ordered', order_id=$1, updated_at=now() WHERE id=$2", [order.id, offerId]);
  if (prod.stock_qty > 0) {
    await p.query(
      `UPDATE products SET stock_qty=GREATEST(stock_qty-$1,0),
       stock=CASE WHEN stock_qty-$1<=0 THEN 'out' WHEN stock_qty-$1<=5 THEN 'low' ELSE stock END
       WHERE id=$2`, [qty, productId]);
  }
  const methodBn = method === "courier" ? "কুরিয়ার ডেলিভারি" : method === "own" ? "দোকানের নিজস্ব ডেলিভারি" : "দোকান থেকে পিকআপ";
  const msg = `আসসালামু আলাইকুম, BazarMap BD থেকে অর্ডার ${order.order_code}\nপণ্য: ${prod.name}${variantSize ? ` (Size: ${variantSize})` : ""}${variantColor ? ` (Color: ${variantColor})` : ""} × ${qty}\nডেলিভারি: ${methodBn}\n${offerId ? `দামাদামির দাম: ৳${unitPrice}\n` : ""}মোট COD: ৳${total} (ডেলিভারি চার্জ ৳${charge}সহ)\nনাম: ${customer}\nমোবাইল: ${wa}\nজেলা: ${order.district}\nঠিকানা: ${address || "পিকআপ"}`;
  return NextResponse.json({
    order: { ...order, store_name: prod.store_name },
    whatsapp_url: `https://wa.me/${prod.store_whatsapp}?text=${encodeURIComponent(msg)}`,
  }, { status: 201 });
}

export async function GET(req: Request) {
  await ensureDb();
  const url = new URL(req.url);
  const token = req.headers.get("x-owner-token") || "";
  const customer = await customerFromToken(req);
  if (!token && !customer) return NextResponse.json({ orders: [] });
  const p = pool();
  if (url.searchParams.get("seller") === "1") {
    const { rows } = await p.query(
      `SELECT o.*, s.name AS store_name FROM orders o JOIN stores s ON s.id=o.store_id
       WHERE ($1<>'' AND s.owner_hash=$1) OR ($2::int IS NOT NULL AND s.seller_id=$2)
       ORDER BY o.created_at DESC LIMIT 200`, [token ? hash(token) : "", customer?.id ?? null]);
    return NextResponse.json({ orders: rows });
  }
  // Daraz-style gating: buyer order list requires login. Guests track by
  // order code + phone only (POST /api/orders/track).
  if (!customer) {
    return NextResponse.json(
      { orders: [], error: "অর্ডার দেখতে login করুন", code: "login_required" }, { status: 401 });
  }
  const { rows } = await p.query(
    `SELECT o.*, s.name AS store_name, s.whatsapp AS store_whatsapp
     FROM orders o JOIN stores s ON s.id=o.store_id
     WHERE o.customer_id=$1 OR o.phone=$2 ORDER BY o.created_at DESC LIMIT 100`,
    [customer.id, customer.phone]);
  return NextResponse.json({ orders: rows });
}
