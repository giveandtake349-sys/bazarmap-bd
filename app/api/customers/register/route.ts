import { NextResponse } from "next/server";
import { pool, ensureDb, hash, rateLimit, clientIp, normBdPhone, DISTRICTS } from "@/lib/db";
import crypto from "crypto";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  await ensureDb();
  const b = await req.json().catch(() => ({}));
  if (b.website) return NextResponse.json({ error: "spam" }, { status: 400 });
  if (!(await rateLimit(clientIp(req), "customer_register", 10))) {
    return NextResponse.json({ error: "অনেক বেশি চেষ্টা — পরে আবার চেষ্টা করুন" }, { status: 429 });
  }
  const phone = normBdPhone(b.phone);
  const name = String(b.name ?? "").trim().slice(0, 60);
  const pin = String(b.pin ?? "");
  const district = DISTRICTS.includes(b.district) ? b.district : "";
  const address = String(b.address ?? "").trim().slice(0, 200);
  if (!phone) return NextResponse.json({ error: "সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)" }, { status: 400 });
  if (name.length < 2) return NextResponse.json({ error: "আপনার নাম দিন" }, { status: 400 });
  if (!/^\d{4}$/.test(pin)) return NextResponse.json({ error: "৪ সংখ্যার PIN দিন" }, { status: 400 });
  const p = pool();
  const existing = await p.query("SELECT id FROM customers WHERE phone=$1", [phone]);
  if (existing.rows[0]) {
    return NextResponse.json({ error: "এই নম্বরে account আছে — PIN দিয়ে login করুন" }, { status: 409 });
  }
  const pinHash = crypto.createHmac("sha256", process.env.ADMIN_KEY || "bazarmap")
    .update(phone + ":" + pin).digest("hex");
  const ins = await p.query(
    "INSERT INTO customers (phone,name,pin_hash,district,address) VALUES ($1,$2,$3,$4,$5) RETURNING id,phone,name,district,address",
    [phone, name, pinHash, district, address]);
  const customer = ins.rows[0];
  // Link past guest orders made with this phone
  await p.query("UPDATE orders SET customer_id=$1 WHERE phone=$2 AND customer_id IS NULL", [customer.id, phone]);
  const token = crypto.randomUUID() + "-" + crypto.randomUUID();
  await p.query("INSERT INTO customer_sessions (token_hash,customer_id) VALUES ($1,$2)", [hash(token), customer.id]);
  return NextResponse.json({ customer, token }, { status: 201 });
}
