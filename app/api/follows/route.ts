import { NextResponse } from "next/server";
import { pool, ensureDb, hash, rateLimit, clientIp, customerFromToken, claimDeviceData, liveFields, stripDamadam } from "@/lib/db";

export const dynamic = "force-dynamic";

// Follow a shop: account-linked when logged in, device-linked for guests
// (claimed into the account on login, like favorites).
export async function GET(req: Request) {
  await ensureDb();
  const token = req.headers.get("x-owner-token") || "";
  const customer = await customerFromToken(req);
  if (!customer) return NextResponse.json({ store_ids: [], stores: [], guest: true });
  if (customer && token) await claimDeviceData(customer.id, token);
  const p = pool(); const h = token ? hash(token) : "";
  const rows = (await p.query(
    `SELECT DISTINCT store_id FROM shop_follows
     WHERE ($1<>'' AND device_hash=$1) OR ($2::int IS NOT NULL AND customer_id=$2)`,
    [h, customer?.id ?? null])).rows;
  const ids = rows.map((r: any) => r.store_id);
  const stores = ids.length ? (await p.query(
    `SELECT s.*, (SELECT COUNT(*)::int FROM products WHERE store_id=s.id) product_count,
     (SELECT COUNT(*)::int FROM reviews WHERE store_id=s.id) review_count,
     (SELECT COUNT(*)::int FROM shop_follows WHERE store_id=s.id) follower_count,
     COALESCE((SELECT string_agg(name,' ') FROM products WHERE store_id=s.id),'') product_names
     FROM stores s WHERE s.id=ANY($1) AND s.hidden=FALSE
       AND (s.verification_status='verified' OR s.is_demo=TRUE)
     ORDER BY s.featured DESC, s.rating DESC`, [ids])).rows : [];
  return NextResponse.json({
    store_ids: ids,
    stores: stores.map((r: any) => ({
      ...stripDamadam(r), rating: Number(r.rating), ...liveFields(r),
      owner_hash: undefined, seller_id: undefined, doc_hash: undefined, doc_photo: undefined,
      doc_last4: undefined, bkash: undefined, trade_license: undefined, trade_photo: undefined,
    })),
  });
}

export async function POST(req: Request) {
  await ensureDb();
  const token = req.headers.get("x-owner-token") || "";
  if (token.length < 16) return NextResponse.json({ error: "token required" }, { status: 400 });
  if (!(await rateLimit(clientIp(req), "follow", 120))) {
    return NextResponse.json({ error: "অনেক বেশি চেষ্টা" }, { status: 429 });
  }
  const b = await req.json().catch(() => ({}));
  const id = parseInt(b.store_id);
  if (!id) return NextResponse.json({ error: "store required" }, { status: 400 });
  const p = pool(); const h = hash(token);
  const customer = await customerFromToken(req);
  if (!customer) return NextResponse.json(
    { error: "দোকান follow করতে login করুন", code: "login_required" }, { status: 401 });
  await claimDeviceData(customer.id, token);
  const del = await p.query(
    `DELETE FROM shop_follows WHERE store_id=$2
       AND (device_hash=$1 OR ($3::int IS NOT NULL AND customer_id=$3)) RETURNING id`,
    [h, id, customer?.id ?? null]);
  let following = false;
  if (!del.rows[0]) {
    await p.query(
      "INSERT INTO shop_follows (device_hash,customer_id,store_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING",
      [h, customer?.id ?? null, id]);
    following = true;
  }
  const cnt = (await p.query(
    "SELECT COUNT(*)::int AS c FROM shop_follows WHERE store_id=$1", [id])).rows[0];
  return NextResponse.json({ following, follower_count: cnt.c });
}
