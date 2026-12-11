import { NextResponse } from "next/server";
import { pool, ensureDb, rateLimit, clientIp } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  await ensureDb();
  const b = await req.json().catch(() => ({}));
  if (b.website) return NextResponse.json({ error: "spam" }, { status: 400 });
  if (!(await rateLimit(clientIp(req), "review", 10))) {
    return NextResponse.json({ error: "অনেক বেশি চেষ্টা — পরে আবার চেষ্টা করুন" }, { status: 429 });
  }
  const sid = parseInt(b.store_id);
  const rating = parseInt(b.rating);
  const author = String(b.author ?? "").trim().slice(0, 40) || "ক্রেতা";
  const text = String(b.text ?? "").trim().slice(0, 300);
  if (!sid || !(rating >= 1 && rating <= 5)) return NextResponse.json({ error: "rating দিন" }, { status: 400 });
  const p = pool();
  const { rows } = await p.query("SELECT id FROM stores WHERE id=$1 AND hidden=FALSE AND (verification_status='verified' OR is_demo=TRUE)", [sid]);
  if (!rows[0]) return NextResponse.json({ error: "not found" }, { status: 404 });
  const pid = parseInt(b.product_id) || null;
  if (pid) {
    const pr = await p.query("SELECT id FROM products WHERE id=$1 AND store_id=$2", [pid, sid]);
    if (!pr.rows[0]) return NextResponse.json({ error: "পণ্য পাওয়া যায়নি" }, { status: 404 });
  }
  await p.query("INSERT INTO reviews (store_id,author,rating,text,product_id) VALUES ($1,$2,$3,$4,$5)",
    [sid, author, rating, text, pid]);
  await p.query(
    "UPDATE stores SET rating=(SELECT ROUND(AVG(rating)::numeric,1) FROM reviews WHERE store_id=$1) WHERE id=$1", [sid]);
  return NextResponse.json({ ok: true }, { status: 201 });
}
