import { NextResponse } from "next/server";
import { pool, ensureDb, rateLimit, clientIp, normBdPhone, toAsciiDigits, pinHash, createSession, claimDeviceData } from "@/lib/db";
import crypto from "crypto";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  await ensureDb();
  const b = await req.json().catch(() => ({}));
  const phone = normBdPhone(b.phone);
  const pin = toAsciiDigits(b.pin ?? "");
  if (!phone) return NextResponse.json({ error: "সঠিক WhatsApp নম্বর দিন (01XXXXXXXXX)" }, { status: 400 });
  if (!/^\d{4}$/.test(pin)) return NextResponse.json({ error: "৪ সংখ্যার PIN দিন" }, { status: 400 });
  if (!(await rateLimit(clientIp(req) + ":" + phone, "customer_login", 8, 15))) {
    return NextResponse.json({ error: "অনেকবার ভুল চেষ্টা — ১৫ মিনিট পরে আবার চেষ্টা করুন" }, { status: 429 });
  }
  const p = pool();
  const { rows } = await p.query("SELECT * FROM customers WHERE phone=$1", [phone]);
  const c = rows[0];
  if (!c) {
    return NextResponse.json(
      { error: "এই নম্বরে কোনো account নেই — আগে account খুলুন", code: "no_account" }, { status: 401 });
  }
  const given = Buffer.from(pinHash(phone, pin));
  const stored = Buffer.from(c.pin_hash || "");
  if (given.length !== stored.length || !crypto.timingSafeEqual(given, stored)) {
    return NextResponse.json({ error: "PIN ঠিক নয় — আবার চেষ্টা করুন" }, { status: 401 });
  }
  // Seller toggle on login upgrades a customer account to seller.
  if (b.role === "seller" && c.role !== "seller") {
    await p.query("UPDATE customers SET role='seller' WHERE id=$1", [c.id]);
    c.role = "seller";
  }
  await p.query("UPDATE orders SET customer_id=$1 WHERE phone=$2 AND customer_id IS NULL", [c.id, phone]);
  await claimDeviceData(c.id, String(b.owner_token ?? ""));
  const token = await createSession(c.id);
  return NextResponse.json({
    customer: { id: c.id, phone: c.phone, name: c.name, district: c.district,
                district_id: c.district_id, address: c.address, role: c.role },
    token,
  });
}
