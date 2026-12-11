import { NextResponse } from "next/server";
import { pool, ensureDb, hash, rateLimit, clientIp } from "@/lib/db";

export const dynamic = "force-dynamic";
const clean = (v: any, max: number) => String(v ?? "").trim().slice(0, max);

export async function POST(req: Request) {
  await ensureDb();
  const b = await req.json().catch(() => ({}));
  if (b.website) return NextResponse.json({ error: "spam" }, { status: 400 });
  const owner = req.headers.get("x-owner-token") || "";
  const sid = parseInt(b.store_id);
  const { rows } = await pool().query("SELECT * FROM stores WHERE id=$1", [sid]);
  if (!rows[0] || !owner || rows[0].owner_hash !== hash(owner)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  if (!(await rateLimit(clientIp(req), "create_product", 30))) {
    return NextResponse.json({ error: "অনেক বেশি চেষ্টা — পরে আবার চেষ্টা করুন" }, { status: 429 });
  }
  const name = clean(b.name, 100);
  const price = parseInt(b.price);
  if (name.length < 2) return NextResponse.json({ error: "পণ্যের নাম দিন" }, { status: 400 });
  if (!(price > 0 && price < 10000000)) return NextResponse.json({ error: "সঠিক দাম দিন" }, { status: 400 });
  const old = parseInt(b.old_price);
  const image = clean(b.image_url, 500);
  if (image && !/^https:\/\//.test(image)) return NextResponse.json({ error: "ছবির link https দিয়ে শুরু হতে হবে" }, { status: 400 });
  const stock = ["in", "low", "out"].includes(b.stock) ? b.stock : "in";
  const ins = await pool().query(
    "INSERT INTO products (store_id,name,price,old_price,category,description,image_url,stock) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *",
    [sid, name, price, old > price ? old : null, clean(b.category, 40), clean(b.description, 300), image, stock]
  );
  return NextResponse.json({ product: ins.rows[0] }, { status: 201 });
}
