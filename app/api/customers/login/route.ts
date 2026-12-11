import { NextResponse } from "next/server";
import { pool, ensureDb, hash, rateLimit, clientIp, normBdPhone } from "@/lib/db";
import crypto from "crypto";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  await ensureDb();
  const b = await req.json().catch(() => ({}));
  const phone = normBdPhone(b.phone);
  const pin = String(b.pin ?? "");
  if (!phone || !/^\d{4}$/.test(pin)) {
    return NextResponse.json({ error: "নম্বর ও ৪ সংখ্যার PIN দিন" }, { status: 400 });
  }
  if (!(await rateLimit(clientIp(req) + ":" + phone, "customer_login", 8, 15))) {
    return NextResponse.json({ error: "অনেকবার ভুল চেষ্টা — ১৫ মিনিট পরে আবার চেষ্টা করুন" }, { status: 429 });
  }
  const p = pool();
  const { rows } = await p.query("SELECT * FROM customers WHERE phone=$1", [phone]);
  const c = rows[0];
  const pinHash = crypto.createHmac("sha256", process.env.ADMIN_KEY || "bazarmap")
    .update(phone + ":" + pin).digest("hex");
  if (!c || c.pin_hash !== pinHash) {
    return NextResponse.json({ error: "নম্বর বা PIN ঠিক নয়" }, { status: 401 });
  }
  await p.query("UPDATE orders SET customer_id=$1 WHERE phone=$2 AND customer_id IS NULL", [c.id, phone]);
  const token = crypto.randomUUID() + "-" + crypto.randomUUID();
  await p.query("INSERT INTO customer_sessions (token_hash,customer_id) VALUES ($1,$2)", [hash(token), c.id]);
  return NextResponse.json({
    customer: { id: c.id, phone: c.phone, name: c.name, district: c.district, address: c.address },
    token,
  });
}
