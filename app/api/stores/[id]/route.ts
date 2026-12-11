import { NextResponse } from "next/server";
import { pool, ensureDb, hash, CATEGORIES, TYPES, DISTRICTS, validImage, validateVerification, resolveDistrict } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await ensureDb();
  const { id } = await ctx.params;
  const sid = parseInt(id);
  if (!sid) return NextResponse.json({ error: "not found" }, { status: 404 });
  const p = pool();
  const { rows } = await p.query("SELECT * FROM stores WHERE id=$1 AND hidden=FALSE AND (verification_status='verified' OR is_demo=TRUE)", [sid]);
  if (!rows[0]) return NextResponse.json({ error: "not found" }, { status: 404 });
  const s = rows[0];
  const products = (await p.query(
    `SELECT p.*, $2 AS store_name, $3 AS store_district, $4 AS store_area, $5 AS store_color,
     $6 AS store_whatsapp, $7 AS store_delivery_charge, $8 AS store_is_demo, $9 AS store_delivery_same, $10 AS store_delivery_other, $11 AS store_free_above, $12 AS store_advance_required
     FROM products p WHERE p.store_id=$1 ORDER BY p.id`,
    [sid, s.name, s.district, s.area, s.color, s.whatsapp, s.delivery_charge, s.is_demo, s.delivery_same, s.delivery_other, s.free_above, s.advance_required])).rows;
  const reviews = (await p.query("SELECT * FROM reviews WHERE store_id=$1 ORDER BY created_at DESC LIMIT 50", [sid])).rows;
  const related = (await p.query(
    `SELECT s.id,s.name,s.type,s.category,s.district,s.area,s.color,s.logo_url,s.verified,s.featured,s.is_demo,s.rating,
     (SELECT COUNT(*)::int FROM products WHERE store_id=s.id) product_count,
     (SELECT COUNT(*)::int FROM reviews WHERE store_id=s.id) review_count
     FROM stores s WHERE s.id<>$1 AND s.hidden=FALSE AND (s.verification_status='verified' OR s.is_demo=TRUE) AND (s.district=$2 OR s.category=$3)
     ORDER BY (s.district=$2) DESC, s.featured DESC, s.rating DESC LIMIT 6`,
    [sid, s.district, s.category])).rows.map((r: any) => ({ ...r, rating: Number(r.rating) }));
  const stats = (await p.query(
    `SELECT (SELECT COUNT(*)::int FROM orders WHERE store_id=$1) orders,
     (SELECT COUNT(*)::int FROM favorites WHERE item_type='store' AND item_id=$1) favorites`, [sid])).rows[0];
  return NextResponse.json({
    store: { ...s, rating: Number(s.rating), owner_hash: undefined, doc_hash: undefined, doc_photo: undefined, doc_last4: undefined, bkash: undefined, trade_license: undefined, trade_photo: undefined, order_count: stats.orders },
    products, reviews, related, stats,
  });
}

async function ownStore(req: Request, sid: number) {
  const owner = req.headers.get("x-owner-token") || "";
  const { rows } = await pool().query("SELECT * FROM stores WHERE id=$1", [sid]);
  if (!rows[0] || !owner || rows[0].owner_hash !== hash(owner)) return null;
  return rows[0];
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await ensureDb();
  const { id } = await ctx.params;
  const sid = parseInt(id);
  if (!(await ownStore(req, sid))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  const clean = (v: any, max: number) => String(v ?? "").trim().slice(0, max);
  const fields: string[] = []; const vals: any[] = [];
  const map: Record<string, [string, number]> = {
    name: ["name", 80], area: ["area", 80], description: ["description", 500],
    hours: ["hours", 60], delivery_area: ["delivery_area", 80], facebook: ["facebook", 200],
  };
  if (b.category !== undefined && CATEGORIES.includes(b.category)) { vals.push(b.category); fields.push(`category=$${vals.length}`); }
  if (b.type !== undefined && TYPES.includes(b.type)) { vals.push(b.type); fields.push(`type=$${vals.length}`); }
  if (b.district !== undefined || b.district_id !== undefined) {
    const dRow = await resolveDistrict(b.district_id, b.district);
    if (!dRow) return NextResponse.json({ error: "সঠিক জেলা বেছে নিন" }, { status: 400 });
    vals.push(dRow.name_bn); fields.push(`district=$${vals.length}`);
    vals.push(dRow.id); fields.push(`district_id=$${vals.length}`);
  }
  if (b.whatsapp !== undefined) {
    const wa = clean(b.whatsapp, 20).replace(/[^\d]/g, "");
    if (!/^8801[3-9]\d{8}$/.test(wa) && !/^01[3-9]\d{8}$/.test(wa)) {
      return NextResponse.json({ error: "সঠিক WhatsApp নম্বর দিন" }, { status: 400 });
    }
    vals.push(wa.startsWith("880") ? wa : "88" + wa); fields.push(`whatsapp=$${vals.length}`);
  }
  for (const k of ["logo_url", "cover_url"]) {
    if (b[k] !== undefined) {
      if (!validImage(String(b[k]))) return NextResponse.json({ error: "ছবি ঠিকমতো দিন" }, { status: 400 });
      vals.push(String(b[k])); fields.push(`${k}=$${vals.length}`);
    }
  }
  const lat = Number(b.lat), lng = Number(b.lng);
  if (b.lat !== undefined && lat > 20.4 && lat < 26.8 && lng > 87.9 && lng < 92.8) {
    vals.push(lat); fields.push(`lat=$${vals.length}`);
    vals.push(lng); fields.push(`lng=$${vals.length}`);
  }
  for (const [k, [col, max]] of Object.entries(map)) {
    if (b[k] !== undefined) { vals.push(clean(b[k], max)); fields.push(`${col}=$${vals.length}`); }
  }
  if (b.delivery_charge !== undefined) {
    vals.push(Math.max(0, Math.min(1000, parseInt(b.delivery_charge) || 0)));
    fields.push(`delivery_charge=$${vals.length}`);
  }
  for (const [k, max] of [["delivery_same", 1000], ["delivery_other", 2000], ["free_above", 100000]] as [string, number][]) {
    if (b[k] !== undefined && Number.isFinite(parseInt(b[k]))) {
      vals.push(Math.max(0, Math.min(max, parseInt(b[k]))));
      fields.push(`${k}=$${vals.length}`);
    }
  }
  if (b.advance_required !== undefined) {
    vals.push(!!b.advance_required); fields.push(`advance_required=$${vals.length}`);
  }
  if (b.verify_path !== undefined) {
    const cur = (await pool().query("SELECT facebook FROM stores WHERE id=$1", [sid])).rows[0];
    const ver = validateVerification(b, clean(b.facebook ?? cur?.facebook ?? "", 200));
    if ("error" in ver) return NextResponse.json({ error: ver.error }, { status: 400 });
    const pairs: [string, any][] = [
      ["verification_status", "pending"], ["verify_path", ver.path], ["verify_name", ver.name],
      ["doc_type", ver.docType], ["doc_last4", ver.last4], ["doc_hash", ver.docHash],
      ["doc_photo", ver.photo], ["fb_followers", ver.followers], ["bkash", ver.bkash],
      ["agreement", true], ["reject_reason", ""], ["trade_license", ver.tradeLicense], ["trade_photo", ver.tradePhoto],
    ];
    for (const [col, v] of pairs) { vals.push(v); fields.push(`${col}=$${vals.length}`); }
  }
  if (!fields.length) return NextResponse.json({ ok: true });
  vals.push(sid);
  await pool().query(`UPDATE stores SET ${fields.join(",")}, updated_at=now() WHERE id=$${vals.length}`, vals);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await ensureDb();
  const { id } = await ctx.params;
  const sid = parseInt(id);
  if (!(await ownStore(req, sid))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  await pool().query("DELETE FROM stores WHERE id=$1", [sid]);
  return NextResponse.json({ ok: true });
}
