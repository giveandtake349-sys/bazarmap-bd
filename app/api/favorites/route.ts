import { NextResponse } from "next/server";
import { pool, ensureDb, hash, rateLimit, clientIp, customerFromToken, claimDeviceData, stripDamadam } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  await ensureDb();
  const token = req.headers.get("x-owner-token") || "";
  const customer = await customerFromToken(req);
  if (!customer) return NextResponse.json({ store_ids: [], product_ids: [], stores: [], products: [], guest: true });
  const p = pool(); const h = token ? hash(token) : "";
  if (customer && token) await claimDeviceData(customer.id, token);
  const favs = (await p.query(
    `SELECT DISTINCT item_type,item_id FROM favorites
     WHERE ($1<>'' AND device_hash=$1) OR ($2::int IS NOT NULL AND customer_id=$2)`,
    [h, customer?.id ?? null])).rows;
  const storeIds = favs.filter((f) => f.item_type === "store").map((f) => f.item_id);
  const productIds = favs.filter((f) => f.item_type === "product").map((f) => f.item_id);
  const stores = storeIds.length ? (await p.query(
    `SELECT s.*, (SELECT COUNT(*)::int FROM products WHERE store_id=s.id) product_count,
     (SELECT COUNT(*)::int FROM reviews WHERE store_id=s.id) review_count,
     COALESCE((SELECT string_agg(name,' ') FROM products WHERE store_id=s.id),'') product_names
     FROM stores s WHERE s.id=ANY($1) AND s.hidden=FALSE AND (s.verification_status='verified' OR s.is_demo=TRUE)`, [storeIds])).rows : [];
  const products = productIds.length ? (await p.query(
    `SELECT p.*, s.name AS store_name, s.district AS store_district, s.area AS store_area,
     s.color AS store_color, s.whatsapp AS store_whatsapp, s.delivery_charge AS store_delivery_charge, s.delivery_same AS store_delivery_same, s.delivery_other AS store_delivery_other, s.free_above AS store_free_above, s.advance_required AS store_advance_required,
     s.is_demo AS store_is_demo, s.logo_url AS store_logo_url
     FROM products p JOIN stores s ON s.id=p.store_id
     WHERE p.id=ANY($1) AND s.hidden=FALSE AND (s.verification_status='verified' OR s.is_demo=TRUE)`, [productIds])).rows : [];
  return NextResponse.json({
    store_ids: storeIds, product_ids: productIds,
    stores: stores.map((r: any) => ({ ...stripDamadam(r), rating: Number(r.rating), owner_hash: undefined, seller_id: undefined, doc_hash: undefined, doc_photo: undefined, doc_last4: undefined, bkash: undefined, trade_license: undefined, trade_photo: undefined })),
    products: products.map(stripDamadam),
  });
}

export async function POST(req: Request) {
  await ensureDb();
  const token = req.headers.get("x-owner-token") || "";
  if (token.length < 16) return NextResponse.json({ error: "token required" }, { status: 400 });
  if (!(await rateLimit(clientIp(req), "favorite", 120))) {
    return NextResponse.json({ error: "অনেক বেশি চেষ্টা" }, { status: 429 });
  }
  const b = await req.json().catch(() => ({}));
  const type = b.item_type === "product" ? "product" : b.item_type === "store" ? "store" : "";
  const id = parseInt(b.item_id);
  if (!type || !id) return NextResponse.json({ error: "item required" }, { status: 400 });
  const p = pool(); const h = hash(token);
  const customer = await customerFromToken(req);
  if (!customer) return NextResponse.json(
    { error: "পছন্দের তালিকায় রাখতে login করুন", code: "login_required" }, { status: 401 });
  const del = await p.query(
    `DELETE FROM favorites WHERE item_type=$2 AND item_id=$3
       AND (device_hash=$1 OR ($4::int IS NOT NULL AND customer_id=$4)) RETURNING id`,
    [h, type, id, customer?.id ?? null]);
  if (del.rows[0]) return NextResponse.json({ favorite: false });
  await p.query(
    "INSERT INTO favorites (device_hash,item_type,item_id,customer_id) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING",
    [h, type, id, customer?.id ?? null]);
  return NextResponse.json({ favorite: true });
}
