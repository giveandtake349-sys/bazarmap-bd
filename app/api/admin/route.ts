import { NextResponse } from "next/server";
import { pool, ensureDb, pinHash, normBdPhone } from "@/lib/db";
import crypto from "crypto";

export const dynamic = "force-dynamic";

function isAdmin(req: Request) {
  const key = process.env.ADMIN_KEY || "";
  const given = req.headers.get("x-admin-key") || "";
  if (!key || given.length !== key.length) return false;
  return crypto.timingSafeEqual(Buffer.from(given), Buffer.from(key));
}

export async function GET(req: Request) {
  await ensureDb();
  if (!isAdmin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const p = pool();
  const stats = (await p.query(
    `SELECT (SELECT COUNT(*)::int FROM stores) stores,
     (SELECT COUNT(*)::int FROM stores WHERE is_demo=FALSE) real_stores,
     (SELECT COUNT(*)::int FROM products) products,
     (SELECT COUNT(*)::int FROM orders) orders,
     (SELECT COUNT(*)::int FROM orders WHERE status='new') new_orders,
     (SELECT COUNT(*)::int FROM reports) reports,
     (SELECT COUNT(*)::int FROM reviews) reviews,
     (SELECT COALESCE(SUM(views),0)::int FROM stores) views,
     (SELECT COALESCE(SUM(wa_clicks),0)::int FROM stores) wa_clicks,
     (SELECT COALESCE(SUM(call_clicks),0)::int FROM stores) call_clicks`)).rows[0];
  const districtCounts = (await p.query(
    `SELECT d.id, d.name_bn AS district, d.division, COUNT(s.id)::int AS stores
     FROM districts d LEFT JOIN stores s ON s.district_id=d.id
     GROUP BY d.id ORDER BY stores DESC, d.name_bn`)).rows;
  const stores = (await p.query(
    `SELECT s.id,s.name,s.type,s.category,s.district,s.area,s.whatsapp,s.facebook,s.verified,s.featured,s.hidden,s.is_demo,s.created_at,s.views,s.wa_clicks,s.call_clicks,s.verification_status,s.verify_path,s.verify_name,s.doc_type,s.doc_last4,s.doc_photo,s.fb_followers,s.bkash,s.agreement,s.reject_reason,s.verification_level,s.doc_verified,s.trade_license,s.trade_photo,s.fb_page_name,s.trade_name,s.name_match,s.pending_name,s.plan,s.plan_expires_at,s.plan_requested,s.plan_requested_at,
     (SELECT COUNT(*)::int FROM orders WHERE store_id=s.id) order_count,
     (SELECT COUNT(*)::int FROM reports WHERE store_id=s.id) report_count,
     (SELECT COUNT(*)::int FROM products WHERE store_id=s.id) product_count
     FROM stores s ORDER BY s.created_at DESC LIMIT 500`)).rows;
  return NextResponse.json({ stores, stats, district_counts: districtCounts });
}

export async function POST(req: Request) {
  await ensureDb();
  if (!isAdmin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  const sid = parseInt(b.store_id);
  if (b.action === "reset_pin") {
    const phone = normBdPhone(b.phone); const pin = String(b.pin ?? "");
    if (!phone || !/^\d{4}$/.test(pin)) {
      return NextResponse.json({ error: "সঠিক নম্বর ও ৪ সংখ্যার নতুন PIN দিন" }, { status: 400 });
    }
    const r = await pool().query("UPDATE customers SET pin_hash=$1 WHERE phone=$2 RETURNING id",
      [pinHash(phone, pin), phone]);
    if (!r.rows[0]) return NextResponse.json({ error: "এই নম্বরে account নেই" }, { status: 404 });
    await pool().query("DELETE FROM customer_sessions WHERE customer_id=$1", [r.rows[0].id]);
    return NextResponse.json({ ok: true });
  }
  if (b.action === "approve_verify" || b.action === "approve_verify_override") {
    const cur = (await pool().query("SELECT name,fb_page_name,trade_name,name_match,verify_path FROM stores WHERE id=$1", [sid])).rows[0];
    if (!cur) return NextResponse.json({ error: "দোকান পাওয়া যায়নি" }, { status: 404 });
    if (cur.name_match === false && b.action !== "approve_verify_override") {
      return NextResponse.json({ error: `নাম মিলছে না: দোকান "${cur.name}" vs ${cur.verify_path === "trade" ? "Trade License" : "Facebook Page"} "${cur.verify_path === "trade" ? cur.trade_name : cur.fb_page_name}" — seller-কে নাম ঠিক করতে বলুন, অথবা যুক্তিসংগত হলে override approve করুন।`, code: "name_mismatch" }, { status: 400 });
    }
    const reason = String(b.reason ?? "").trim().slice(0, 300);
    if (b.action === "approve_verify_override" && reason.length < 3) {
      return NextResponse.json({ error: "Override approve-এর কারণ লিখুন (যেমন: বাংলা বনাম English বানান)" }, { status: 400 });
    }
    await pool().query(
      `UPDATE stores SET verification_status='verified', verification_level=GREATEST(verification_level,1),
       verified=doc_verified, hidden=FALSE, name_match=TRUE,
       reject_reason=$2 WHERE id=$1`,
      [sid, b.action === "approve_verify_override" ? `Admin override: ${reason}` : ""]);
    return NextResponse.json({ ok: true });
  }
  if (b.action === "activate_plan") {
    const plan = b.plan === "pro" ? "pro" : b.plan === "featured" ? "featured" : "";
    if (!plan) return NextResponse.json({ error: "Plan বেছে নিন (featured/pro)" }, { status: 400 });
    const days = Math.max(0, Math.min(365, b.days === undefined ? 30 : parseInt(b.days) || 0));
    const cur = (await pool().query("SELECT doc_verified,is_demo FROM stores WHERE id=$1", [sid])).rows[0];
    if (!cur) return NextResponse.json({ error: "দোকান পাওয়া যায়নি" }, { status: 404 });
    if (!cur.doc_verified && !cur.is_demo) {
      return NextResponse.json({ error: "Featured/Pro শুধু Level 2 Verified Pro (NID/Passport verified) দোকানের জন্য" }, { status: 400 });
    }
    const r = await pool().query(
      `UPDATE stores SET plan=$2, plan_expires_at=now() + ($3 || ' days')::interval,
       featured=TRUE, plan_requested='' WHERE id=$1 RETURNING plan,plan_expires_at`,
      [sid, plan, String(days)]);
    return NextResponse.json({ ok: true, ...r.rows[0] });
  }
  if (b.action === "cancel_plan") {
    await pool().query(
      "UPDATE stores SET plan='free', plan_expires_at=NULL, featured=FALSE, plan_requested='' WHERE id=$1", [sid]);
    return NextResponse.json({ ok: true });
  }
  if (b.action === "approve_rename" || b.action === "reject_rename") {
    if (b.action === "activate_plan") {
    const plan = b.plan === "pro" ? "pro" : b.plan === "featured" ? "featured" : "";
    if (!plan) return NextResponse.json({ error: "Plan বেছে নিন (featured/pro)" }, { status: 400 });
    const days = Math.max(0, Math.min(365, b.days === undefined ? 30 : parseInt(b.days) || 0));
    const cur = (await pool().query("SELECT doc_verified,is_demo FROM stores WHERE id=$1", [sid])).rows[0];
    if (!cur) return NextResponse.json({ error: "দোকান পাওয়া যায়নি" }, { status: 404 });
    if (!cur.doc_verified && !cur.is_demo) {
      return NextResponse.json({ error: "Featured/Pro শুধু Level 2 Verified Pro (NID/Passport verified) দোকানের জন্য" }, { status: 400 });
    }
    const r = await pool().query(
      `UPDATE stores SET plan=$2, plan_expires_at=now() + ($3 || ' days')::interval,
       featured=TRUE, plan_requested='' WHERE id=$1 RETURNING plan,plan_expires_at`,
      [sid, plan, String(days)]);
    return NextResponse.json({ ok: true, ...r.rows[0] });
  }
  if (b.action === "cancel_plan") {
    await pool().query(
      "UPDATE stores SET plan='free', plan_expires_at=NULL, featured=FALSE, plan_requested='' WHERE id=$1", [sid]);
    return NextResponse.json({ ok: true });
  }
  if (b.action === "approve_rename") {
      await pool().query(
        "UPDATE stores SET name=pending_name, pending_name='', name_match=TRUE WHERE id=$1 AND pending_name<>''", [sid]);
    } else {
      await pool().query("UPDATE stores SET pending_name='' WHERE id=$1", [sid]);
    }
    return NextResponse.json({ ok: true });
  }
  if (b.action === "approve_doc") {
    // Level 2 Verified Pro: NID/Passport verified.
    await pool().query(
      `UPDATE stores SET doc_verified=TRUE, verified=TRUE, verification_level=2,
       verification_status='verified', hidden=FALSE WHERE id=$1 AND doc_hash<>''`, [sid]);
    return NextResponse.json({ ok: true });
  }
  if (b.action === "delete_trade_photo") {
    await pool().query("UPDATE stores SET trade_photo='' WHERE id=$1", [sid]);
    return NextResponse.json({ ok: true });
  }
  if (b.action === "reject_verify") {
    const reason = String(b.reason ?? "").trim().slice(0, 300) || "তথ্য যাচাই করা যায়নি";
    await pool().query(
      "UPDATE stores SET verification_status='rejected', verified=FALSE, reject_reason=$2 WHERE id=$1", [sid, reason]);
    return NextResponse.json({ ok: true });
  }
  if (b.action === "delete_doc_photo") {
    await pool().query("UPDATE stores SET doc_photo='' WHERE id=$1", [sid]);
    return NextResponse.json({ ok: true });
  }
  const p = pool();
  switch (b.action) {
    case "hide": await p.query("UPDATE stores SET hidden=TRUE WHERE id=$1", [sid]); break;
    case "approve": await p.query("UPDATE stores SET hidden=FALSE WHERE id=$1", [sid]); break;
    case "verify": await p.query("UPDATE stores SET verified=NOT verified WHERE id=$1", [sid]); break;
    case "feature": {
      const r = await p.query("SELECT doc_verified,is_demo,featured FROM stores WHERE id=$1", [sid]);
      if (r.rows[0] && !r.rows[0].featured && !r.rows[0].doc_verified && !r.rows[0].is_demo) {
        return NextResponse.json({ error: "Featured/Pro শুধু Level 2 Verified Pro (NID/Passport verified) দোকানের জন্য" }, { status: 400 });
      }
      await p.query("UPDATE stores SET featured=NOT featured WHERE id=$1", [sid]); break;
    }
    case "delete": await p.query("DELETE FROM stores WHERE id=$1", [sid]); break;
    default: return NextResponse.json({ error: "unknown action" }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
