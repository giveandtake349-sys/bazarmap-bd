import { NextResponse } from "next/server";
import { pool, ensureDb, rateLimit, clientIp, normBdPhone, toAsciiDigits, resolveDistrict, pinHash, createSession, claimDeviceData } from "@/lib/db";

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
  const pin = toAsciiDigits(b.pin ?? "");
  const role = b.role === "seller" ? "seller" : "customer";
  const address = String(b.address ?? "").trim().slice(0, 200);
  if (!phone) return NextResponse.json({ error: "সঠিক WhatsApp নম্বর দিন (01XXXXXXXXX)" }, { status: 400 });
  if (name.length < 2) return NextResponse.json({ error: "আপনার নাম দিন" }, { status: 400 });
  const districtRow = await resolveDistrict(b.district_id, b.district || "ঢাকা");
  if (!districtRow) return NextResponse.json({ error: "সঠিক জেলা বেছে নিন (৬৪ জেলার তালিকা থেকে)" }, { status: 400 });
  if (!/^\d{4}$/.test(pin)) return NextResponse.json({ error: "৪ সংখ্যার PIN দিন" }, { status: 400 });
  if (b.pin_confirm !== undefined && toAsciiDigits(b.pin_confirm) !== pin) {
    return NextResponse.json({ error: "দুইবার দেওয়া PIN মিলছে না — আবার দিন" }, { status: 400 });
  }
  if (!b.agreement) return NextResponse.json({ error: "শর্তে সম্মতি দিয়ে tick দিন" }, { status: 400 });
  const p = pool();
  const existing = await p.query("SELECT id FROM customers WHERE phone=$1", [phone]);
  if (existing.rows[0]) {
    return NextResponse.json(
      { error: "এই নম্বরে আগেই account আছে — PIN দিয়ে login করুন", code: "exists" }, { status: 409 });
  }
  const ins = await p.query(
    `INSERT INTO customers (phone,name,pin_hash,district,district_id,address,role)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id,phone,name,district,district_id,address,role`,
    [phone, name, pinHash(phone, pin), districtRow.name_bn, districtRow.id, address, role]);
  const customer = ins.rows[0];
  await p.query("UPDATE orders SET customer_id=$1 WHERE phone=$2 AND customer_id IS NULL", [customer.id, phone]);
  await claimDeviceData(customer.id, String(b.owner_token ?? ""));
  const token = await createSession(customer.id);
  return NextResponse.json({ customer, token }, { status: 201 });
}
