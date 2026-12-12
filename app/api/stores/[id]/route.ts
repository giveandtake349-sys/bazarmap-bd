import { NextResponse } from "next/server";
import { pool, ensureDb, CATEGORIES, TYPES, validImage, validateVerification, resolveDistrict, canManageStore, liveFields, validTime, cleanOpenDays, shopNamesMatch, normBdPhone } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await ensureDb();
  const { id } = await ctx.params;
  const sid = parseInt(id);
  if (!sid) return NextResponse.json({ error: "not found" }, { status: 404 });
  const p = pool();
  const { rows } = await p.query("SELECT * FROM stores WHERE id=$1", [sid]);
  const row0 = rows[0];
  const isPublic = row0 && !row0.hidden && (row0.verification_status === 'verified' || row0.is_demo);
  if (!row0 || (!isPublic && !(await canManageStore(req, row0)))) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  const s = rows[0];
  const products = (await p.query(
    `SELECT p.*, $2 AS store_name, $3 AS store_district, $4 AS store_area, $5 AS store_color,
     $6 AS store_whatsapp, $7 AS store_delivery_charge, $8 AS store_is_demo, $9 AS store_delivery_same, $10 AS store_delivery_other, $11 AS store_free_above, $12 AS store_advance_required, $13 AS store_logo_url, $14 AS store_color2
     FROM products p WHERE p.store_id=$1 ORDER BY p.id`,
    [sid, s.name, s.district, s.area, s.color, s.whatsapp, s.delivery_charge, s.is_demo, s.delivery_same, s.delivery_other, s.free_above, s.advance_required, s.logo_url || '', s.color])).rows;
  const reviews = (await p.query("SELECT * FROM reviews WHERE store_id=$1 ORDER BY created_at DESC LIMIT 50", [sid])).rows;
  const related = (await p.query(
    `SELECT s.id,s.name,s.type,s.category,s.district,s.area,s.color,s.logo_url,s.verified,s.featured,s.is_demo,s.rating,
     s.open_time,s.close_time,s.open_days,s.live_until,s.announcement,s.whatsapp,s.facebook,s.description,s.hours,
     (SELECT COUNT(*)::int FROM products WHERE store_id=s.id) product_count,
     (SELECT COUNT(*)::int FROM reviews WHERE store_id=s.id) review_count,
     (SELECT COUNT(*)::int FROM shop_follows WHERE store_id=s.id) follower_count
     FROM stores s WHERE s.id<>$1 AND s.hidden=FALSE AND (s.verification_status='verified' OR s.is_demo=TRUE) AND (s.district=$2 OR s.category=$3)
     ORDER BY (s.district=$2) DESC, (CASE WHEN s.plan='pro' AND s.plan_expires_at>now() THEN 2 WHEN s.plan='featured' AND s.plan_expires_at>now() THEN 1 WHEN s.is_demo AND s.featured THEN 1 ELSE 0 END) DESC, s.rating DESC LIMIT 6`,
    [sid, s.district, s.category])).rows.map((r: any) => ({ ...r, rating: Number(r.rating), ...liveFields(r) }));
  const stats = (await p.query(
    `SELECT (SELECT COUNT(*)::int FROM orders WHERE store_id=$1) orders,
     (SELECT COUNT(*)::int FROM favorites WHERE item_type='store' AND item_id=$1) favorites,
     (SELECT COUNT(*)::int FROM shop_follows WHERE store_id=$1) followers,
     COALESCE((SELECT SUM(sold_count)::int FROM products WHERE store_id=$1),0) sold`, [sid])).rows[0];
  return NextResponse.json({
    store: { ...s, rating: Number(s.rating), owner_hash: undefined, seller_id: undefined, doc_hash: undefined, doc_photo: undefined, doc_last4: undefined, bkash: undefined, trade_license: undefined, trade_photo: undefined, order_count: stats.orders, sold_count: stats.sold, ...liveFields({ ...s, follower_count: stats.followers }) },
    products, reviews, related, stats,
  });
}

async function ownStore(req: Request, sid: number) {
  const { rows } = await pool().query("SELECT * FROM stores WHERE id=$1", [sid]);
  if (!(await canManageStore(req, rows[0]))) return null;
  return rows[0];
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await ensureDb();
  const { id } = await ctx.params;
  const sid = parseInt(id);
  const curStore = await ownStore(req, sid);
  if (!curStore) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  const clean = (v: any, max: number) => String(v ?? "").trim().slice(0, max);
  const fields: string[] = []; const vals: any[] = [];
  const map: Record<string, [string, number]> = {
    area: ["area", 80], description: ["description", 500],
    hours: ["hours", 60], delivery_area: ["delivery_area", 80], facebook: ["facebook", 200],
  };
  let renameNotice = "";
  if (b.name !== undefined && clean(b.name, 80) && clean(b.name, 80) !== curStore.name) {
    const newName = clean(b.name, 80);
    const proof = curStore.verify_path === "trade" ? curStore.trade_name : curStore.fb_page_name;
    if (curStore.verification_status === "verified" && proof && !shopNamesMatch(newName, proof)) {
      // Safer: public name changes only after admin re-approval.
      vals.push(newName); fields.push(`pending_name=$${vals.length}`);
      renameNotice = "নতুন নামটি Facebook Page / Trade License-এর নামের সাথে মিলছে না — admin approve করলে নাম বদলাবে, ততক্ষণ পুরনো নামই দেখাবে।";
    } else {
      vals.push(newName); fields.push(`name=$${vals.length}`);
      if (proof) { vals.push(shopNamesMatch(newName, proof)); fields.push(`name_match=$${vals.length}`); }
      if (curStore.verification_status === "name_mismatch" && proof && shopNamesMatch(newName, proof)) {
        vals.push("pending"); fields.push(`verification_status=$${vals.length}`);
      }
    }
  }
  if (b.category !== undefined && CATEGORIES.includes(b.category)) { vals.push(b.category); fields.push(`category=$${vals.length}`); }
  if (b.type !== undefined && TYPES.includes(b.type)) { vals.push(b.type); fields.push(`type=$${vals.length}`); }
  if (b.district !== undefined || b.district_id !== undefined) {
    const dRow = await resolveDistrict(b.district_id, b.district);
    if (!dRow) return NextResponse.json({ error: "সঠিক জেলা বেছে নিন" }, { status: 400 });
    vals.push(dRow.name_bn); fields.push(`district=$${vals.length}`);
    vals.push(dRow.id); fields.push(`district_id=$${vals.length}`);
  }
  if (b.whatsapp !== undefined) {
    const wa = normBdPhone(b.whatsapp);
    if (!wa) return NextResponse.json({ error: "সঠিক WhatsApp নম্বর দিন" }, { status: 400 });
    vals.push(wa); fields.push(`whatsapp=$${vals.length}`);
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
  if (b.open_time !== undefined) {
    if (!validTime(b.open_time)) return NextResponse.json({ error: "খোলার সময় ঠিকমতো দিন" }, { status: 400 });
    vals.push(b.open_time); fields.push(`open_time=$${vals.length}`);
  }
  if (b.close_time !== undefined) {
    if (!validTime(b.close_time)) return NextResponse.json({ error: "বন্ধের সময় ঠিকমতো দিন" }, { status: 400 });
    vals.push(b.close_time); fields.push(`close_time=$${vals.length}`);
  }
  if (b.open_days !== undefined) { vals.push(cleanOpenDays(b.open_days)); fields.push(`open_days=$${vals.length}`); }
  if (b.announcement !== undefined) { vals.push(clean(b.announcement, 160)); fields.push(`announcement=$${vals.length}`); }
  if (b.damadam_enabled !== undefined) { vals.push(!!b.damadam_enabled); fields.push(`damadam_enabled=$${vals.length}`); }
  if (b.damadam_min_pct !== undefined) { vals.push(Math.max(50, Math.min(100, parseInt(b.damadam_min_pct) || 70))); fields.push(`damadam_min_pct=$${vals.length}`); }
  if (b.damadam_auto_accept_pct !== undefined) { vals.push(Math.max(0, Math.min(100, parseInt(b.damadam_auto_accept_pct) || 0))); fields.push(`damadam_auto_accept_pct=$${vals.length}`); }
  if (b.upgrade_request !== undefined) {
    const plan = b.upgrade_request === "pro" ? "pro" : b.upgrade_request === "featured" ? "featured" : "";
    if (!plan) return NextResponse.json({ error: "Plan বেছে নিন" }, { status: 400 });
    vals.push(plan); fields.push(`plan_requested=$${vals.length}`);
    fields.push(`plan_requested_at=now()`);
  }
  if (b.live !== undefined) {
    // LIVE selling flag, auto-expires after 2 hours
    if (b.live) fields.push(`live_until=now() + interval '2 hours'`);
    else fields.push(`live_until=NULL`);
  }
  if (b.verify_path !== undefined) {
    const ver = validateVerification(
      { ...b, name: clean(b.name, 80) || curStore.name },
      clean(b.facebook ?? curStore.facebook ?? "", 200));
    if ("error" in ver) return NextResponse.json({ error: ver.error }, { status: 400 });
    const pairs: [string, any][] = [
      ["verification_status", ver.nameMatch ? "pending" : "name_mismatch"], ["verify_path", ver.path], ["verify_name", ver.name],
      ["doc_type", ver.docType], ["doc_last4", ver.last4], ["doc_hash", ver.docHash],
      ["doc_photo", ver.photo], ["fb_followers", ver.followers], ["bkash", ver.bkash],
      ["agreement", true], ["reject_reason", ""], ["trade_license", ver.tradeLicense], ["trade_photo", ver.tradePhoto],
      ["fb_page_name", ver.fbPageName], ["trade_name", ver.tradeName], ["name_match", ver.nameMatch],
    ];
    if (b.facebook !== undefined) pairs.push(["facebook", clean(b.facebook, 200)]);
    for (const [col, v] of pairs) { vals.push(v); fields.push(`${col}=$${vals.length}`); }
  }
  if (!fields.length) return NextResponse.json({ ok: true });
  vals.push(sid);
  const upd = await pool().query(
    `UPDATE stores SET ${fields.join(",")}, updated_at=now() WHERE id=$${vals.length} RETURNING *`, vals);
  const r = upd.rows[0];
  return NextResponse.json({ ok: true, notice: renameNotice || undefined, store: { id: r.id, name: r.name, pending_name: r.pending_name, verification_status: r.verification_status, name_match: r.name_match, ...liveFields(r) } });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await ensureDb();
  const { id } = await ctx.params;
  const sid = parseInt(id);
  if (!(await ownStore(req, sid))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  await pool().query("DELETE FROM stores WHERE id=$1", [sid]);
  return NextResponse.json({ ok: true });
}
