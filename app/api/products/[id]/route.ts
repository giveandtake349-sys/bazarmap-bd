import { NextResponse } from "next/server";
import { pool, ensureDb, hash, CATEGORIES, validImage } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await ensureDb();
  const pid = parseInt((await ctx.params).id);
  const p = pool();
  const { rows } = await p.query(
    `SELECT p.*, s.name AS store_name, s.district AS store_district, s.area AS store_area,
     s.color AS store_color, s.whatsapp AS store_whatsapp, s.delivery_charge AS store_delivery_charge, s.delivery_same AS store_delivery_same, s.delivery_other AS store_delivery_other, s.free_above AS store_free_above, s.advance_required AS store_advance_required,
     s.is_demo AS store_is_demo, s.category AS store_category, s.rating AS store_rating,
     s.verified AS store_verified, s.type AS store_type, s.logo_url AS store_logo_url
     FROM products p JOIN stores s ON s.id=p.store_id WHERE p.id=$1 AND s.hidden=FALSE AND (s.verification_status='verified' OR s.is_demo=TRUE)`, [pid]);
  const product = rows[0];
  if (!product) return NextResponse.json({ error: "not found" }, { status: 404 });
  const join = `SELECT p.*, s.name AS store_name, s.district AS store_district, s.area AS store_area,
    s.color AS store_color, s.whatsapp AS store_whatsapp, s.delivery_charge AS store_delivery_charge, s.delivery_same AS store_delivery_same, s.delivery_other AS store_delivery_other, s.free_above AS store_free_above, s.advance_required AS store_advance_required,
    s.is_demo AS store_is_demo FROM products p JOIN stores s ON s.id=p.store_id WHERE s.hidden=FALSE AND (s.verification_status='verified' OR s.is_demo=TRUE)`;
  const sameStore = (await p.query(`${join} AND p.store_id=$1 AND p.id<>$2 ORDER BY p.id LIMIT 6`,
    [product.store_id, pid])).rows;
  const similar = (await p.query(
    `${join} AND p.store_id<>$1 AND (p.category=$2 OR s.category=$2) ORDER BY s.featured DESC, p.created_at DESC LIMIT 6`,
    [product.store_id, product.category || product.store_category])).rows;
  return NextResponse.json({ product, same_store: sameStore, similar });
}

async function ownProduct(req: Request, pid: number) {
  const owner = req.headers.get("x-owner-token") || "";
  const { rows } = await pool().query(
    "SELECT p.* FROM products p JOIN stores s ON s.id=p.store_id WHERE p.id=$1 AND s.owner_hash=$2",
    [pid, owner ? hash(owner) : ""]
  );
  return rows[0] || null;
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await ensureDb();
  const pid = parseInt((await ctx.params).id);
  if (!(await ownProduct(req, pid))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  if (b.stock && ["in", "low", "out"].includes(b.stock)) {
    await pool().query("UPDATE products SET stock=$1 WHERE id=$2", [b.stock, pid]);
  }
  const price = parseInt(b.price);
  if (price > 0 && price < 10000000) await pool().query("UPDATE products SET price=$1 WHERE id=$2", [price, pid]);
  const clean = (v: any, max: number) => String(v ?? "").trim().slice(0, max);
  if (b.name !== undefined && clean(b.name, 100).length >= 2)
    await pool().query("UPDATE products SET name=$1 WHERE id=$2", [clean(b.name, 100), pid]);
  if (b.description !== undefined)
    await pool().query("UPDATE products SET description=$1 WHERE id=$2", [clean(b.description, 300), pid]);
  if (b.category !== undefined && CATEGORIES.includes(b.category))
    await pool().query("UPDATE products SET category=$1 WHERE id=$2", [b.category, pid]);
  if (b.old_price !== undefined) {
    const old = parseInt(b.old_price);
    await pool().query("UPDATE products SET old_price=$1 WHERE id=$2", [old > 0 ? old : null, pid]);
  }
  if (b.image_url !== undefined) {
    if (!validImage(String(b.image_url))) return NextResponse.json({ error: "ছবি ঠিকমতো দিন" }, { status: 400 });
    await pool().query("UPDATE products SET image_url=$1 WHERE id=$2", [String(b.image_url), pid]);
  }
  await pool().query("UPDATE products SET updated_at=now() WHERE id=$1", [pid]);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await ensureDb();
  const pid = parseInt((await ctx.params).id);
  if (!(await ownProduct(req, pid))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  await pool().query("DELETE FROM products WHERE id=$1", [pid]);
  return NextResponse.json({ ok: true });
}
