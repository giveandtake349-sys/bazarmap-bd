import { NextResponse } from "next/server";
import { pool, ensureDb, hash, ORDER_STATUSES } from "@/lib/db";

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
  const seller = await p.query(
    `UPDATE orders o SET status=$1, updated_at=now() FROM stores s
     WHERE o.id=$2 AND s.id=o.store_id AND s.owner_hash=$3 RETURNING o.*`,
    [status, oid, token ? hash(token) : ""]);
  if (seller.rows[0]) return NextResponse.json({ order: seller.rows[0] });
  if (status === "cancelled") {
    const buyer = await p.query(
      "UPDATE orders SET status='cancelled', updated_at=now() WHERE id=$1 AND buyer_hash=$2 AND status='new' RETURNING *",
      [oid, token ? hash(token) : ""]);
    if (buyer.rows[0]) return NextResponse.json({ order: buyer.rows[0] });
  }
  return NextResponse.json({ error: "forbidden" }, { status: 403 });
}
