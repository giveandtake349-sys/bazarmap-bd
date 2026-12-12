import { NextResponse } from "next/server";
import { pool, ensureDb, hash, ORDER_STATUSES, customerFromToken, stripDamadam } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await ensureDb();
  const oid = parseInt((await ctx.params).id);
  const token = req.headers.get("x-owner-token") || "";
  const b = await req.json().catch(() => ({}));
  const status = String(b.status || "");
  if (!ORDER_STATUSES.includes(status)) {
    return NextResponse.json({ error: "সঠিক status দিন" }, { status: 400 });
  }
  const p = pool();
  // Seller (store owner) can set any status; buyer can only cancel own order.
  const before = (await p.query("SELECT * FROM orders WHERE id=$1", [oid])).rows[0];
  const customer = await customerFromToken(req);
  const seller = await p.query(
    `UPDATE orders o SET status=$1, updated_at=now() FROM stores s
     WHERE o.id=$2 AND s.id=o.store_id
       AND (($3<>'' AND s.owner_hash=$3) OR ($4::int IS NOT NULL AND s.seller_id=$4)) RETURNING o.*`,
    [status, oid, token ? hash(token) : "", customer?.id ?? null]);
  if (seller.rows[0]) {
    if (before && before.status !== "delivered" && status === "delivered" && before.product_id) {
      await p.query("UPDATE products SET sold_count=sold_count+$1 WHERE id=$2", [before.qty, before.product_id]);
    }
    if (before && ["cancelled", "returned"].includes(status) &&
        !["cancelled", "returned", "delivered"].includes(before.status) && before.product_id) {
      await p.query(
        `UPDATE products SET stock_qty=CASE WHEN stock_qty>=0 THEN stock_qty+$1 ELSE stock_qty END,
         stock=CASE WHEN stock='out' THEN 'in' ELSE stock END WHERE id=$2`, [before.qty, before.product_id]);
    }
    return NextResponse.json({ order: stripDamadam(seller.rows[0]) });
  }
  if (status === "cancelled") {
    const buyer = await p.query(
      "UPDATE orders SET status='cancelled', updated_at=now() WHERE id=$1 AND buyer_hash=$2 AND status='new' RETURNING *",
      [oid, token ? hash(token) : ""]);
    if (buyer.rows[0]) {
      if (before?.product_id) {
        await p.query(
          `UPDATE products SET stock_qty=CASE WHEN stock_qty>=0 THEN stock_qty+$1 ELSE stock_qty END,
           stock=CASE WHEN stock='out' THEN 'in' ELSE stock END WHERE id=$2`, [before.qty, before.product_id]);
      }
      return NextResponse.json({ order: stripDamadam(buyer.rows[0]) });
    }
  }
  return NextResponse.json({ error: "forbidden" }, { status: 403 });
}
