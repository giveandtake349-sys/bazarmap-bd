import { NextResponse } from "next/server";
import { pool, ensureDb, customerFromToken, DISTRICTS } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  await ensureDb();
  const c = await customerFromToken(req);
  if (!c) return NextResponse.json({ error: "login করুন" }, { status: 401 });
  const p = pool();
  const orders = (await p.query(
    `SELECT o.*, s.name AS store_name, s.whatsapp AS store_whatsapp
     FROM orders o JOIN stores s ON s.id=o.store_id
     WHERE o.customer_id=$1 OR o.phone=$2 ORDER BY o.created_at DESC LIMIT 100`,
    [c.id, c.phone])).rows;
  const addresses = (await p.query(
    "SELECT * FROM customer_addresses WHERE customer_id=$1 ORDER BY id", [c.id])).rows;
  return NextResponse.json({ customer: c, orders, addresses });
}

export async function PATCH(req: Request) {
  await ensureDb();
  const c = await customerFromToken(req);
  if (!c) return NextResponse.json({ error: "login করুন" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const name = String(b.name ?? c.name).trim().slice(0, 60) || c.name;
  const district = DISTRICTS.includes(b.district) ? b.district : c.district;
  const address = String(b.address ?? c.address).trim().slice(0, 200);
  const { rows } = await pool().query(
    "UPDATE customers SET name=$1,district=$2,address=$3 WHERE id=$4 RETURNING id,phone,name,district,address",
    [name, district, address, c.id]);
  return NextResponse.json({ customer: rows[0] });
}
