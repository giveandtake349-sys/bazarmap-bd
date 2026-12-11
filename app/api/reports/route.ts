import { NextResponse } from "next/server";
import { pool, ensureDb, rateLimit, clientIp } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  await ensureDb();
  const b = await req.json().catch(() => ({}));
  if (!(await rateLimit(clientIp(req), "report", 10))) {
    return NextResponse.json({ error: "অনেক বেশি চেষ্টা" }, { status: 429 });
  }
  const sid = parseInt(b.store_id);
  if (!sid) return NextResponse.json({ error: "store required" }, { status: 400 });
  await pool().query("INSERT INTO reports (store_id,reason) VALUES ($1,$2)",
    [sid, String(b.reason ?? "").trim().slice(0, 200)]);
  return NextResponse.json({ ok: true }, { status: 201 });
}
