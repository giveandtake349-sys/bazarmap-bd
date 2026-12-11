import { NextResponse } from "next/server";
import { pool, ensureDb, rateLimit, clientIp, normBdPhone } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  await ensureDb();
  const b = await req.json().catch(() => ({}));
  const code = String(b.order_code ?? "").trim().toUpperCase().slice(0, 20);
  const phone = normBdPhone(b.phone);
  if (!code || !phone) return NextResponse.json({ error: "Order code ও মোবাইল নম্বর দিন" }, { status: 400 });
  if (!(await rateLimit(clientIp(req) + ":" + phone, "order_track", 15, 15))) {
    return NextResponse.json({ error: "অনেক বেশি চেষ্টা — পরে আবার চেষ্টা করুন" }, { status: 429 });
  }
  const { rows } = await pool().query(
    `SELECT o.id,o.order_code,o.product_name,o.qty,o.unit_price,o.delivery_charge,o.total,
     o.status,o.delivery_method,o.district,o.created_at,o.customer_name,
     s.name AS store_name, s.whatsapp AS store_whatsapp, s.district AS store_district
     FROM orders o JOIN stores s ON s.id=o.store_id
     WHERE o.order_code=$1 AND o.phone=$2`, [code, phone]);
  if (!rows[0]) return NextResponse.json({ error: "এই code ও নম্বরে কোনো অর্ডার পাওয়া যায়নি" }, { status: 404 });
  return NextResponse.json({ order: rows[0] });
}
