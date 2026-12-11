import { NextResponse } from "next/server";
import { pool, ensureDb, hash } from "@/lib/db";

export const dynamic = "force-dynamic";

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
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await ensureDb();
  const pid = parseInt((await ctx.params).id);
  if (!(await ownProduct(req, pid))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  await pool().query("DELETE FROM products WHERE id=$1", [pid]);
  return NextResponse.json({ ok: true });
}
