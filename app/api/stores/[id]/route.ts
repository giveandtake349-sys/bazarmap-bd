import { NextResponse } from "next/server";
import { pool, ensureDb, hash } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await ensureDb();
  const { id } = await ctx.params;
  const sid = parseInt(id);
  if (!sid) return NextResponse.json({ error: "not found" }, { status: 404 });
  const p = pool();
  const { rows } = await p.query("SELECT * FROM stores WHERE id=$1 AND hidden=FALSE", [sid]);
  if (!rows[0]) return NextResponse.json({ error: "not found" }, { status: 404 });
  const s = rows[0];
  const products = (await p.query("SELECT * FROM products WHERE store_id=$1 ORDER BY id", [sid])).rows;
  const reviews = (await p.query("SELECT * FROM reviews WHERE store_id=$1 ORDER BY created_at DESC LIMIT 50", [sid])).rows;
  return NextResponse.json({
    store: { ...s, rating: Number(s.rating), owner_hash: undefined },
    products, reviews,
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
  for (const [k, [col, max]] of Object.entries(map)) {
    if (b[k] !== undefined) { vals.push(clean(b[k], max)); fields.push(`${col}=$${vals.length}`); }
  }
  if (b.delivery_charge !== undefined) {
    vals.push(Math.max(0, Math.min(1000, parseInt(b.delivery_charge) || 0)));
    fields.push(`delivery_charge=$${vals.length}`);
  }
  if (!fields.length) return NextResponse.json({ ok: true });
  vals.push(sid);
  await pool().query(`UPDATE stores SET ${fields.join(",")} WHERE id=$${vals.length}`, vals);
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
