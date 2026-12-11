import { NextResponse } from "next/server";
import { pool, ensureDb } from "@/lib/db";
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
  const stores = (await p.query(
    `SELECT s.id,s.name,s.type,s.category,s.district,s.area,s.whatsapp,s.verified,s.featured,s.hidden,s.is_demo,s.created_at,
     (SELECT COUNT(*)::int FROM reports WHERE store_id=s.id) report_count,
     (SELECT COUNT(*)::int FROM products WHERE store_id=s.id) product_count
     FROM stores s ORDER BY s.created_at DESC LIMIT 500`)).rows;
  return NextResponse.json({ stores });
}

export async function POST(req: Request) {
  await ensureDb();
  if (!isAdmin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  const sid = parseInt(b.store_id);
  const p = pool();
  switch (b.action) {
    case "hide": await p.query("UPDATE stores SET hidden=TRUE WHERE id=$1", [sid]); break;
    case "approve": await p.query("UPDATE stores SET hidden=FALSE WHERE id=$1", [sid]); break;
    case "verify": await p.query("UPDATE stores SET verified=NOT verified WHERE id=$1", [sid]); break;
    case "feature": await p.query("UPDATE stores SET featured=NOT featured WHERE id=$1", [sid]); break;
    case "delete": await p.query("DELETE FROM stores WHERE id=$1", [sid]); break;
    default: return NextResponse.json({ error: "unknown action" }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
