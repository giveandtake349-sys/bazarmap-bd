import { NextResponse } from "next/server";
import { pool, ensureDb, customerFromToken, DISTRICTS } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  await ensureDb();
  const c = await customerFromToken(req);
  if (!c) return NextResponse.json({ error: "login করুন" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const address = String(b.address ?? "").trim().slice(0, 200);
  if (address.length < 5) return NextResponse.json({ error: "ঠিকানা দিন" }, { status: 400 });
  const { rows } = await pool().query(
    "INSERT INTO customer_addresses (customer_id,label,district,address) VALUES ($1,$2,$3,$4) RETURNING *",
    [c.id, String(b.label ?? "বাসা").trim().slice(0, 30) || "বাসা",
     DISTRICTS.includes(b.district) ? b.district : "", address]);
  return NextResponse.json({ address: rows[0] }, { status: 201 });
}

export async function DELETE(req: Request) {
  await ensureDb();
  const c = await customerFromToken(req);
  if (!c) return NextResponse.json({ error: "login করুন" }, { status: 401 });
  const id = parseInt(new URL(req.url).searchParams.get("id") || "");
  await pool().query("DELETE FROM customer_addresses WHERE id=$1 AND customer_id=$2", [id, c.id]);
  return NextResponse.json({ ok: true });
}
