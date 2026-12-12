import { NextResponse } from "next/server";
import { pool, ensureDb, customerFromToken, resolveDistrict, pinHash, normBdPhone, validImage, toAsciiDigits, stripDamadam } from "@/lib/db";
import crypto from "crypto";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  await ensureDb();
  const c = await customerFromToken(req);
  if (!c) return NextResponse.json({ error: "login করুন" }, { status: 401 });
  const p = pool();
  const orders = (await p.query(
    `SELECT o.*, s.name AS store_name, s.whatsapp AS store_whatsapp, s.logo_url AS store_logo_url, s.color AS store_color
     FROM orders o JOIN stores s ON s.id=o.store_id
     WHERE o.customer_id=$1 OR o.phone=$2 ORDER BY o.created_at DESC LIMIT 100`,
    [c.id, c.phone])).rows;
  const addresses = (await p.query(
    "SELECT * FROM customer_addresses WHERE customer_id=$1 ORDER BY id", [c.id])).rows;
  const stores = (await p.query(
    "SELECT id,name,verification_status,hidden FROM stores WHERE seller_id=$1 ORDER BY created_at DESC",
    [c.id])).rows;
  return NextResponse.json({ customer: c, orders: orders.map(stripDamadam), addresses, stores });
}

export async function PATCH(req: Request) {
  await ensureDb();
  const c = await customerFromToken(req);
  if (!c) return NextResponse.json({ error: "login করুন" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const p = pool();
  // PIN change
  if (b.new_pin !== undefined) {
    const cur = toAsciiDigits(b.current_pin ?? ""); const next = toAsciiDigits(b.new_pin ?? "");
    if (!/^\d{4}$/.test(next)) return NextResponse.json({ error: "নতুন PIN ৪ সংখ্যার হতে হবে" }, { status: 400 });
    const { rows } = await p.query("SELECT pin_hash,phone FROM customers WHERE id=$1", [c.id]);
    const given = Buffer.from(pinHash(rows[0].phone, cur));
    const stored = Buffer.from(rows[0].pin_hash || "");
    if (given.length !== stored.length || !crypto.timingSafeEqual(given, stored)) {
      return NextResponse.json({ error: "বর্তমান PIN ঠিক নয়" }, { status: 401 });
    }
    await p.query("UPDATE customers SET pin_hash=$1 WHERE id=$2", [pinHash(rows[0].phone, next), c.id]);
    return NextResponse.json({ ok: true });
  }
  const name = String(b.name ?? c.name).trim().slice(0, 60) || c.name;
  const districtRow = await resolveDistrict(b.district_id, b.district ?? c.district);
  const address = String(b.address ?? c.address).trim().slice(0, 200);
  const role = b.role === "seller" ? "seller" : c.role;
  const photo = b.photo_url !== undefined ? String(b.photo_url) : (c.photo_url ?? "");
  if (!validImage(photo)) return NextResponse.json({ error: "ছবি ঠিকমতো দিন" }, { status: 400 });
  const notify = b.notify_orders !== undefined ? !!b.notify_orders : (c.notify_orders ?? true);
  const { rows } = await p.query(
    `UPDATE customers SET name=$1,district=$2,district_id=$3,address=$4,role=$5,photo_url=$6,notify_orders=$7
     WHERE id=$8 RETURNING id,phone,name,district,district_id,address,role,photo_url,notify_orders`,
    [name, districtRow?.name_bn ?? c.district, districtRow?.id ?? c.district_id, address, role, photo, notify, c.id]);
  return NextResponse.json({ customer: rows[0] });
}

// Delete own account (PIN confirm). Stores are detached + hidden, orders kept for sellers.
export async function DELETE(req: Request) {
  await ensureDb();
  const c = await customerFromToken(req);
  if (!c) return NextResponse.json({ error: "login করুন" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const p = pool();
  const { rows } = await p.query("SELECT pin_hash,phone FROM customers WHERE id=$1", [c.id]);
  if (!rows[0] || pinHash(rows[0].phone, toAsciiDigits(b.pin ?? "")) !== rows[0].pin_hash) {
    return NextResponse.json({ error: "PIN ঠিক নয়" }, { status: 401 });
  }
  await p.query("UPDATE stores SET hidden=TRUE WHERE seller_id=$1", [c.id]);
  await p.query("DELETE FROM customers WHERE id=$1", [c.id]);
  return NextResponse.json({ ok: true });
}
