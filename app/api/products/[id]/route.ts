import { NextResponse } from "next/server";
import { pool, ensureDb, canManageStore, CATEGORIES, validImage, similarityScore, deliveryCharge } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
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
    s.is_demo AS store_is_demo, s.logo_url AS store_logo_url FROM products p JOIN stores s ON s.id=p.store_id WHERE s.hidden=FALSE AND (s.verification_status='verified' OR s.is_demo=TRUE)`;
  const sameStore = (await p.query(`${join} AND p.store_id=$1 AND p.id<>$2 ORDER BY p.id LIMIT 6`,
    [product.store_id, pid])).rows;
  const similar = (await p.query(
    `${join} AND p.store_id<>$1 AND (p.category=$2 OR s.category=$2) ORDER BY s.featured DESC, p.created_at DESC LIMIT 6`,
    [product.store_id, product.category || product.store_category])).rows;
  const fav = (await p.query(
    "SELECT COUNT(*)::int AS c FROM favorites WHERE item_type='product' AND item_id=$1", [pid])).rows[0];
  const rev = (await p.query(
    `SELECT COALESCE(ROUND(AVG(rating)::numeric,1),0) AS avg, COUNT(*)::int AS c
     FROM reviews WHERE product_id=$1`, [pid])).rows[0];
  const productReviews = (await p.query(
    "SELECT * FROM reviews WHERE product_id=$1 ORDER BY created_at DESC LIMIT 30", [pid])).rows;
  // Price comparison: similar products in OTHER verified shops, total =
  // price + courier delivery to the customer's district, cheapest first.
  const custDistrict = new URL(req.url).searchParams.get("district") || product.store_district;
  const candidates = (await p.query(
    `${join} AND p.store_id<>$1 AND (p.category=$2 OR s.category=$2) AND p.stock<>'out' LIMIT 200`,
    [product.store_id, product.category || product.store_category])).rows;
  const withTotal = (x: any, isSelf: boolean) => {
    const charge = deliveryCharge(
      { district: x.store_district, delivery_same: x.store_delivery_same,
        delivery_other: x.store_delivery_other, free_above: x.store_free_above },
      "courier", custDistrict, x.price);
    return { ...x, is_self: isSelf, delivery_to_you: charge, total_to_you: x.price + charge };
  };
  const compared = candidates
    .map((x: any) => ({ x, score: similarityScore(product, x) }))
    .filter(({ score }: any) => score >= 0.34)
    .sort((a: any, b: any) => b.score - a.score).slice(0, 8)
    .map(({ x }: any) => withTotal(x, false));
  const comparison = compared.length
    ? [withTotal(product, true), ...compared].sort((a: any, b: any) => a.total_to_you - b.total_to_you)
    : [];
  return NextResponse.json({
    product: { ...product, favorite_count: fav.c, product_rating: Number(rev.avg), product_review_count: rev.c },
    same_store: sameStore, similar, reviews: productReviews, comparison,
    compare_district: custDistrict,
  });
}

async function ownProduct(req: Request, pid: number) {
  const { rows } = await pool().query(
    `SELECT p.*, s.owner_hash AS _owner_hash, s.seller_id AS _seller_id
     FROM products p JOIN stores s ON s.id=p.store_id WHERE p.id=$1`, [pid]);
  const row = rows[0];
  if (!row) return null;
  const ok = await canManageStore(req, { owner_hash: row._owner_hash, seller_id: row._seller_id });
  return ok ? row : null;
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
  for (const [k, max] of [["brand",60],["subcategory",60],["sizes",200],["colors",200],["weight",40],["warranty",120],["tags",300],["sku",60]] as [string,number][]) {
    if (b[k] !== undefined) await pool().query(`UPDATE products SET ${k}=$1 WHERE id=$2`, [clean(b[k], max), pid]);
  }
  if (b.stock_qty !== undefined && Number.isFinite(parseInt(b.stock_qty))) {
    const q = Math.max(0, Math.min(100000, parseInt(b.stock_qty)));
    await pool().query("UPDATE products SET stock_qty=$1, stock=$2 WHERE id=$3",
      [q, q === 0 ? "out" : q <= 5 ? "low" : "in", pid]);
  }
  if (b.return_days !== undefined && Number.isFinite(parseInt(b.return_days))) {
    await pool().query("UPDATE products SET return_days=$1 WHERE id=$2",
      [Math.max(0, Math.min(90, parseInt(b.return_days))), pid]);
  }
  if (Array.isArray(b.images)) {
    const imgs = b.images.slice(0, 5).map(String);
    for (const im of imgs) if (!validImage(im)) return NextResponse.json({ error: "ছবি ঠিকমতো দিন" }, { status: 400 });
    await pool().query("UPDATE products SET images=$1, image_url=$2 WHERE id=$3",
      [JSON.stringify(imgs), imgs[0] || "", pid]);
  }
  if (b.damadam_enabled !== undefined)
    await pool().query("UPDATE products SET damadam_enabled=$1 WHERE id=$2", [!!b.damadam_enabled, pid]);
  if (b.damadam_min_pct !== undefined && Number.isFinite(parseInt(b.damadam_min_pct)))
    await pool().query("UPDATE products SET damadam_min_pct=$1 WHERE id=$2",
      [Math.max(0, Math.min(100, parseInt(b.damadam_min_pct))), pid]);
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
