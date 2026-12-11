import { NextResponse } from "next/server";
import { pool, ensureDb, hash, clientIp } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await ensureDb();
  const sid = parseInt((await ctx.params).id);
  const b = await req.json().catch(() => ({}));
  const kind = ["view", "whatsapp", "call"].includes(b.kind) ? b.kind : "";
  if (!sid || !kind) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const p = pool();
  if (kind === "view") {
    const viewer = hash((req.headers.get("x-owner-token") || clientIp(req)) + ":view");
    const ins = await p.query(
      "INSERT INTO store_views (store_id,viewer_hash) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING store_id",
      [sid, viewer]);
    if (ins.rows[0]) await p.query("UPDATE stores SET views=views+1 WHERE id=$1", [sid]);
  } else if (kind === "whatsapp") {
    await p.query("UPDATE stores SET wa_clicks=wa_clicks+1 WHERE id=$1", [sid]);
  } else {
    await p.query("UPDATE stores SET call_clicks=call_clicks+1 WHERE id=$1", [sid]);
  }
  return NextResponse.json({ ok: true });
}
